import { promises as fs } from "fs";
import path from "path";
import type { ProjectDTO } from "@/types/project";

const MARKDOWN_DIR = process.env.VERCEL
  ? path.join("/tmp", "data", "markdown")
  : path.join(process.cwd(), "data", "markdown");

const SAFE_SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

function resolveSafeMarkdownPath(slug: string): string {
  if (!SAFE_SLUG_REGEX.test(slug)) {
    throw new Error("Invalid project slug for Markdown file path");
  }
  const baseDir = path.resolve(MARKDOWN_DIR);
  const resolved = path.resolve(baseDir, `${slug}.md`);
  if (!resolved.startsWith(`${baseDir}${path.sep}`)) {
    throw new Error("Resolved Markdown file path escaped target directory");
  }
  return resolved;
}

export function getMarkdownRelativePath(slug: string): string {
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, "");
  return `data/markdown/${safeSlug || "project"}.md`;
}

export function projectToMarkdown(project: ProjectDTO): string {
  const lines: string[] = [
    "---",
    `title: ${JSON.stringify(project.title)}`,
    `slug: ${JSON.stringify(project.slug)}`,
    `status: ${JSON.stringify(project.status)}`,
    ...(project.github ? [`github: ${JSON.stringify(project.github.url)}`] : []),
    ...(project.techStack.length > 0
      ? [`tech_stack: [${project.techStack.map((t) => JSON.stringify(t)).join(", ")}]`]
      : []),
    `created_at: ${JSON.stringify(project.createdAt)}`,
    ...(project.startedAt ? [`started_at: ${JSON.stringify(project.startedAt)}`] : []),
    `updated_at: ${JSON.stringify(project.updatedAt)}`,
    ...(project.completedAt ? [`completed_at: ${JSON.stringify(project.completedAt)}`] : []),
    "---",
    "",
    `# ${project.title}`,
    "",
  ];

  if (project.overview.trim()) {
    lines.push("## Project Overview", "", project.overview.trim(), "");
  }

  if (project.github) {
    lines.push("## GitHub Repository", "");
    lines.push(`- **Repository**: [${project.github.owner}/${project.github.repo}](${project.github.url})`);
    if (project.github.language) {
      lines.push(`- **Primary Language**: ${project.github.language}`);
    }
    if (typeof project.github.stars === "number") {
      lines.push(`- **Stars**: ${project.github.stars}`);
    }
    if (project.github.languages.length > 0) {
      lines.push(`- **Languages**: ${project.github.languages.join(", ")}`);
    }
    lines.push("");
  }

  if (project.techStack.length > 0) {
    lines.push("## Tech Stack", "");
    lines.push(project.techStack.map((tech) => `- ${tech}`).join("\n"), "");
  }

  lines.push("## Features", "");
  if (project.learningGoals.length === 0) {
    lines.push("_No features added yet._", "");
  } else {
    lines.push(project.learningGoals.map((f) => f.text).join("\n\n"), "");
  }

  lines.push("## Concepts", "");
  if (project.concepts.length === 0) {
    lines.push("_No concepts added yet._", "");
  } else {
    lines.push(project.concepts.join("\n\n"), "");
  }

  lines.push("## Todo List", "");
  if (project.pendingTasks.length === 0) {
    lines.push("_No todos added yet._", "");
  } else {
    for (const task of project.pendingTasks) {
      lines.push(`- [${task.completed ? "x" : " "}] ${task.text}`);
    }
    lines.push("");
  }

  lines.push("## Detailed Project Explanation", "");
  if (project.detailedExplanation.trim()) {
    lines.push(project.detailedExplanation.trim(), "");
  } else {
    lines.push(
      "_Finish the project and connect a GitHub repository to generate an AI-powered explanation, or write your notes here._",
      ""
    );
  }

  return lines.join("\n");
}

export async function syncProjectMarkdownFile(
  project: ProjectDTO
): Promise<string> {
  const filePath = resolveSafeMarkdownPath(project.slug);
  try {
    await fs.mkdir(MARKDOWN_DIR, { recursive: true });
    const content = projectToMarkdown(project);
    await fs.writeFile(filePath, content, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    // On read-only serverless filesystems, Supabase remains source of truth and /api/projects/[id]/markdown generates on the fly
    if (code !== "EROFS" && code !== "EACCES") {
      throw err;
    }
  }
  return filePath;
}

export async function deleteProjectMarkdownFile(slug: string): Promise<void> {
  const filePath = resolveSafeMarkdownPath(slug);
  try {
    await fs.unlink(filePath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT" && code !== "EROFS" && code !== "EACCES") {
      throw err;
    }
  }
}
