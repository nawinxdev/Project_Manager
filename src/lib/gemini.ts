import { GoogleGenAI, Type } from "@google/genai";
import { ExternalServiceError } from "@/lib/errors";
import type { GithubRepoContext } from "@/lib/github";
import type { ProjectDTO } from "@/types/project";

export interface GeminiAnalysisResult {
  overview: string;
  techStack: string[];
  detailedExplanation: string;
}

export async function analyzeRepositoryWithGemini(
  project: ProjectDTO,
  repoContext: GithubRepoContext
): Promise<GeminiAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ExternalServiceError(
      "GEMINI_API_KEY is not configured in .env. Add a Gemini API key or choose 'Save without AI' to write your own explanation.",
      503
    );
  }

  const ai = new GoogleGenAI({ apiKey });

  const featuresText =
    project.learningGoals.length > 0
      ? project.learningGoals.map((g) => `- ${g.text}`).join("\n")
      : "None specified";

  const conceptsText =
    project.concepts.length > 0
      ? project.concepts.map((c) => `- ${c}`).join("\n")
      : "None specified";

  const prompt = [
    "You are a senior software engineer writing a clear, accurate technical dossier for a developer's personal project archive.",
    "Analyze the GitHub repository context below and return structured JSON.",
    "",
    `Project Title: ${project.title}`,
    `GitHub Repo: ${repoContext.owner}/${repoContext.repo} (${repoContext.url})`,
    `Repo Description: ${repoContext.description || "None"}`,
    `Languages: ${repoContext.languages.join(", ") || repoContext.language || "Unknown"}`,
    `Topics: ${repoContext.topics.join(", ") || "None"}`,
    "",
    "Planned features:",
    featuresText,
    "",
    "Concepts to learn and apply:",
    conceptsText,
    "",
    "Repository file tree (sample):",
    repoContext.fileTree.join("\n") || "Unavailable",
    "",
    repoContext.manifestFile
      ? `Manifest (${repoContext.manifestFile.name}):\n${repoContext.manifestFile.content}`
      : "Manifest: Not found",
    "",
    "README excerpt:",
    repoContext.readme || "No README available",
    "",
    "Instructions:",
    "1. overview: Write 2-3 crisp, concrete sentences summarizing what the project does and how it is built (for a grid card).",
    "2. techStack: List 3-10 concrete technologies, languages, frameworks, and libraries actually evidenced in the repo.",
    "3. detailedExplanation: Write a structured Markdown explanation with sections: '### What This Project Does', '### Architecture & Key Modules', '### Technical Highlights', and '### Learning Outcomes' (connecting back to the developer's learning goals). Be grounded strictly in the provided repo data.",
  ].join("\n");

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: {
              type: Type.STRING,
              description: "2-3 sentence summary of the project for the grid card",
            },
            techStack: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of technologies detected in the repository",
            },
            detailedExplanation: {
              type: Type.STRING,
              description: "Detailed Markdown explanation of the project",
            },
          },
          required: ["overview", "techStack", "detailedExplanation"],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new ExternalServiceError(
        "Gemini returned an empty response while analyzing the repository.",
        502
      );
    }

    const parsed = JSON.parse(rawText) as Partial<GeminiAnalysisResult>;
    return {
      overview:
        parsed.overview?.trim() ||
        repoContext.description ||
        `Completed repository ${repoContext.owner}/${repoContext.repo}.`,
      techStack:
        Array.isArray(parsed.techStack) && parsed.techStack.length > 0
          ? parsed.techStack.slice(0, 15)
          : repoContext.languages,
      detailedExplanation:
        parsed.detailedExplanation?.trim() ||
        `### Overview\n\nRepository analyzed from [${repoContext.owner}/${repoContext.repo}](${repoContext.url}).`,
    };
  } catch (err) {
    if (err instanceof ExternalServiceError) {
      throw err;
    }
    const detail = err instanceof Error ? err.message : "Unknown Gemini error";
    throw new ExternalServiceError(
      `Gemini analysis failed: ${detail}`,
      502
    );
  }
}

export function buildFallbackExplanation(
  project: ProjectDTO,
  repoContext: GithubRepoContext
): GeminiAnalysisResult {
  const overview =
    repoContext.description?.trim() ||
    `${project.title} — archived from GitHub repository ${repoContext.owner}/${repoContext.repo}.`;

  const techStack = Array.from(
    new Set([...repoContext.languages, ...repoContext.topics])
  ).slice(0, 10);

  const detailedExplanation = [
    "### What This Project Does",
    "",
    overview,
    "",
    "### Repository Snapshot",
    "",
    `- **Repository**: [${repoContext.owner}/${repoContext.repo}](${repoContext.url})`,
    `- **Default Branch**: \`${repoContext.defaultBranch}\``,
    `- **Primary Language**: ${repoContext.language || "Not detected"}`,
    `- **Files Indexed**: ${repoContext.fileTree.length}`,
    "",
    repoContext.readme
      ? `### README Excerpt\n\n${repoContext.readme.slice(0, 2000)}`
      : "### Notes\n\nAdd your own explanation of the project architecture and key takeaways here, or click **Re-analyze with AI** once `GEMINI_API_KEY` is configured.",
  ].join("\n");

  return { overview, techStack, detailedExplanation };
}
