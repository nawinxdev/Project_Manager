import { GoogleGenAI, Type } from "@google/genai";
import { ExternalServiceError } from "@/lib/errors";
import type { GithubRepoContext } from "@/lib/github";
import type { ParsedMarkdownProjectDTO, ProjectDTO } from "@/types/project";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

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
      model: getGeminiModel(),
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

export async function parseMarkdownProjectsWithGemini(
  markdown: string
): Promise<ParsedMarkdownProjectDTO[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ExternalServiceError(
      "GEMINI_API_KEY is not configured. Add a Gemini API key in your environment variables to analyze Markdown.",
      503
    );
  }

  const ai = new GoogleGenAI({ apiKey });

  const prompt = [
    "You are an expert AI and systems engineering architect.",
    "A developer pasted a Markdown document describing either a single project or a multi-project learning roadmap.",
    "Extract EVERY distinct project from the Markdown and categorize it into structured fields for a Project Manager app.",
    "",
    "Rules:",
    "1. If the Markdown contains multiple numbered or titled projects (e.g. Project 01, Project 02, ...), return ALL of them in order (up to 20 projects). If it describes a single project, return an array with 1 project.",
    "2. title: Clean project title (max 120 chars, e.g. 'Project 01: Smart Project & Task Management System').",
    "3. overview: 2-3 crisp sentences describing the project's objective, difficulty/level, and what the developer will build.",
    "4. features: A clean, readable plain-text comment block summarizing all product Features and AI Integration items for this project (use short bullet lines with '- ' or concise paragraphs; no Markdown headings).",
    "5. concepts: A clean, readable plain-text comment block summarizing all AI Concepts and System Design Concepts to learn for this project (use short bullet lines with '- ' or concise paragraphs; no Markdown headings).",
    "6. todos: An actionable array of 6 to 15 concrete todo tasks tailored to this project — synthesize the project's key features, Expected Deliverables, and any Reusable Project Completion Checklist / engineering documentation steps mentioned in the Markdown.",
    "7. techStack: Up to 10 concrete technologies/frameworks/databases mentioned in the project or roadmap (e.g. Next.js, Node.js, TypeScript, PostgreSQL, Redis, Gemini, Docker).",
    "8. detailedExplanation: A concise, well-structured Markdown analysis for the project detail page with sections: '### Objective & Scope', '### Architecture & Key Trade-offs', and '### Expected Deliverables'.",
    "",
    "--- BEGIN USER MARKDOWN ---",
    markdown.slice(0, 80_000),
    "--- END USER MARKDOWN ---",
  ].join("\n");

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            projects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: {
                    type: Type.STRING,
                    description: "Project title (max 120 characters)",
                  },
                  overview: {
                    type: Type.STRING,
                    description: "2-3 sentence summary of the project",
                  },
                  features: {
                    type: Type.STRING,
                    description:
                      "Readable comment block listing project features and AI integrations",
                  },
                  concepts: {
                    type: Type.STRING,
                    description:
                      "Readable comment block listing AI and System Design concepts",
                  },
                  todos: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      "Actionable todo list items combining deliverables and checklist steps",
                  },
                  techStack: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Concrete technologies for this project",
                  },
                  detailedExplanation: {
                    type: Type.STRING,
                    description:
                      "Structured Markdown analysis of the project architecture and deliverables",
                  },
                },
                required: [
                  "title",
                  "overview",
                  "features",
                  "concepts",
                  "todos",
                  "techStack",
                  "detailedExplanation",
                ],
              },
            },
          },
          required: ["projects"],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new ExternalServiceError(
        "Gemini returned an empty response while analyzing Markdown.",
        502
      );
    }

    const parsed = JSON.parse(rawText) as {
      projects?: Partial<ParsedMarkdownProjectDTO>[];
    };

    if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
      throw new ExternalServiceError(
        "Gemini could not extract any projects from the provided Markdown.",
        502
      );
    }

    return parsed.projects
      .slice(0, 20)
      .map((item, idx) => ({
        title: (item.title?.trim() || `Imported Project ${idx + 1}`).slice(
          0,
          120
        ),
        overview: (item.overview?.trim() || "").slice(0, 1500),
        features: (item.features?.trim() || "").slice(0, 10_000),
        concepts: (item.concepts?.trim() || "").slice(0, 10_000),
        todos: Array.isArray(item.todos)
          ? item.todos
              .map((t) => (typeof t === "string" ? t.trim() : ""))
              .filter(Boolean)
              .slice(0, 50)
          : [],
        techStack: Array.isArray(item.techStack)
          ? item.techStack
              .map((t) => (typeof t === "string" ? t.trim() : ""))
              .filter(Boolean)
              .slice(0, 20)
          : [],
        detailedExplanation: (item.detailedExplanation?.trim() || "").slice(
          0,
          50_000
        ),
      }));
  } catch (err) {
    if (err instanceof ExternalServiceError) {
      throw err;
    }
    const detail = err instanceof Error ? err.message : "Unknown Gemini error";
    throw new ExternalServiceError(
      `Gemini Markdown analysis failed: ${detail}`,
      502
    );
  }
}
