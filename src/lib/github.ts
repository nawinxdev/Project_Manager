import { ExternalServiceError, ValidationError } from "@/lib/errors";

export interface ParsedGithubRepo {
  owner: string;
  repo: string;
  canonicalUrl: string;
}

export interface GithubRepoContext {
  url: string;
  owner: string;
  repo: string;
  avatarUrl: string | null;
  description: string | null;
  stars: number;
  forks: number;
  language: string | null;
  languages: string[];
  topics: string[];
  defaultBranch: string;
  readme: string;
  fileTree: string[];
  manifestFile: { name: string; content: string } | null;
}

const GITHUB_OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const GITHUB_REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/;
const GITHUB_FETCH_TIMEOUT_MS = 15_000;

export function parseGithubUrl(rawUrl: string): ParsedGithubRepo {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ValidationError("Enter a valid GitHub repository URL");
  }

  if (parsed.protocol !== "https:") {
    throw new ValidationError("GitHub repository URL must use https://");
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    throw new ValidationError("Repository URL must point to github.com");
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length < 2) {
    throw new ValidationError(
      "GitHub URL must include both owner and repository name"
    );
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");

  if (
    !GITHUB_OWNER_REGEX.test(owner) ||
    !GITHUB_REPO_REGEX.test(repo) ||
    repo === "." ||
    repo === ".."
  ) {
    throw new ValidationError(
      "GitHub URL contains an invalid owner or repository name"
    );
  }

  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
  };
}

async function githubFetch(url: string, token?: string): Promise<Response> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== "api.github.com") {
    throw new ValidationError("Refusing to send request outside api.github.com");
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Project-Manager-App",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  const effectiveToken = token?.trim() || process.env.GITHUB_TOKEN?.trim();
  if (effectiveToken) {
    headers.Authorization = `Bearer ${effectiveToken}`;
  }

  return fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
  });
}

async function fetchTextContent(
  owner: string,
  repo: string,
  filePath: string,
  token?: string
): Promise<string | null> {
  const safeOwner = encodeURIComponent(owner);
  const safeRepo = encodeURIComponent(repo);
  const res = await githubFetch(
    `https://api.github.com/repos/${safeOwner}/${safeRepo}/contents/${encodeURIComponent(filePath)}`,
    token
  );
  if (!res.ok) return null;

  const data = (await res.json()) as { content?: string; encoding?: string };
  if (!data.content || data.encoding !== "base64") return null;

  return Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf8");
}

export async function fetchRepoContext(
  githubUrl: string,
  token?: string
): Promise<GithubRepoContext> {
  const { owner, repo, canonicalUrl } = parseGithubUrl(githubUrl);
  const safeOwner = encodeURIComponent(owner);
  const safeRepo = encodeURIComponent(repo);

  const repoRes = await githubFetch(
    `https://api.github.com/repos/${safeOwner}/${safeRepo}`,
    token
  );

  if (repoRes.status === 404) {
    throw new ExternalServiceError(
      `Repository "${owner}/${repo}" was not found. If it is private, provide a GitHub token.`,
      404
    );
  }

  if (repoRes.status === 403 || repoRes.status === 429) {
    throw new ExternalServiceError(
      "GitHub API rate limit reached or access denied. Add a GitHub token and retry.",
      429
    );
  }

  if (!repoRes.ok) {
    throw new ExternalServiceError(
      `GitHub API returned status ${repoRes.status} while fetching repository metadata.`,
      502
    );
  }

  const repoData = (await repoRes.json()) as {
    html_url?: string;
    description?: string | null;
    stargazers_count?: number;
    forks_count?: number;
    language?: string | null;
    topics?: string[];
    default_branch?: string;
    owner?: { avatar_url?: string };
  };

  const defaultBranch = repoData.default_branch || "main";

  const [languagesRes, readmeRes, treeRes] = await Promise.all([
    githubFetch(
      `https://api.github.com/repos/${safeOwner}/${safeRepo}/languages`,
      token
    ),
    githubFetch(
      `https://api.github.com/repos/${safeOwner}/${safeRepo}/readme`,
      token
    ),
    githubFetch(
      `https://api.github.com/repos/${safeOwner}/${safeRepo}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
      token
    ),
  ]);

  let languages: string[] = [];
  if (languagesRes.ok) {
    const langObj = (await languagesRes.json()) as Record<string, number>;
    languages = Object.entries(langObj)
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name)
      .slice(0, 12);
  }

  let readme = "";
  if (readmeRes.ok) {
    const readmeData = (await readmeRes.json()) as {
      content?: string;
      encoding?: string;
    };
    if (readmeData.content && readmeData.encoding === "base64") {
      readme = Buffer.from(
        readmeData.content.replace(/\n/g, ""),
        "base64"
      )
        .toString("utf8")
        .slice(0, 8000);
    }
  }

  let fileTree: string[] = [];
  if (treeRes.ok) {
    const treeData = (await treeRes.json()) as {
      tree?: { path?: string; type?: string }[];
    };
    fileTree = (treeData.tree ?? [])
      .filter((entry) => entry.path && entry.type === "blob")
      .map((entry) => entry.path as string)
      .slice(0, 150);
  }

  const manifestCandidates = [
    "package.json",
    "pyproject.toml",
    "requirements.txt",
    "Cargo.toml",
    "go.mod",
  ];
  let manifestFile: { name: string; content: string } | null = null;
  for (const candidate of manifestCandidates) {
    if (fileTree.includes(candidate)) {
      const content = await fetchTextContent(owner, repo, candidate, token);
      if (content) {
        manifestFile = { name: candidate, content: content.slice(0, 4000) };
        break;
      }
    }
  }

  const safeHtmlUrl =
    repoData.html_url &&
    repoData.html_url.startsWith("https://github.com/")
      ? repoData.html_url
      : canonicalUrl;

  const safeAvatarUrl =
    repoData.owner?.avatar_url &&
    repoData.owner.avatar_url.startsWith("https://")
      ? repoData.owner.avatar_url
      : null;

  return {
    url: safeHtmlUrl,
    owner,
    repo,
    avatarUrl: safeAvatarUrl,
    description: repoData.description ?? null,
    stars: repoData.stargazers_count ?? 0,
    forks: repoData.forks_count ?? 0,
    language: repoData.language ?? languages[0] ?? null,
    languages,
    topics: repoData.topics ?? [],
    defaultBranch,
    readme,
    fileTree,
    manifestFile,
  };
}
