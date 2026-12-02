import { z } from "zod";

const checklistItemInputSchema = z.object({
  id: z.string().uuid().optional(),
  text: z.string().trim().min(1, "Item text cannot be empty").max(10_000),
  completed: z.boolean().optional().default(false),
});

export const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Project title is required")
    .max(120, "Project title must be 120 characters or fewer"),
  status: z.enum(["planned", "active"]).optional().default("planned"),
  overview: z.string().max(1500).optional().default(""),
  detailedExplanation: z.string().max(50_000).optional().default(""),
  techStack: z.array(z.string().trim().min(1).max(60)).max(30).optional().default([]),
  concepts: z.array(z.string().trim().min(1).max(10_000)).max(50).default([]),
  learningGoals: z.array(checklistItemInputSchema).max(50).default([]),
  pendingTasks: z.array(checklistItemInputSchema).max(100).default([]),
});

export const parseMarkdownSchema = z.object({
  markdown: z
    .string()
    .trim()
    .min(10, "Paste at least 10 characters of Markdown to analyze")
    .max(100_000, "Markdown input must be 100,000 characters or fewer"),
});

export const updateProjectSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    status: z.enum(["planned", "active", "completed"]).optional(),
    overview: z.string().max(1500).optional(),
    detailedExplanation: z.string().max(50_000).optional(),
    techStack: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    concepts: z.array(z.string().trim().min(1).max(10_000)).max(50).optional(),
    learningGoals: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          text: z.string().trim().min(1).max(10_000),
          completed: z.boolean(),
        })
      )
      .max(50)
      .optional(),
    pendingTasks: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          text: z.string().trim().min(1).max(500),
          completed: z.boolean(),
        })
      )
      .max(100)
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export const analyzeRepoSchema = z.object({
  githubUrl: z
    .string()
    .trim()
    .url("Enter a valid GitHub repository URL")
    .refine(
      (value) => {
        try {
          const parsed = new URL(value);
          const host = parsed.hostname.toLowerCase();
          const segments = parsed.pathname.split("/").filter(Boolean);
          if (parsed.protocol !== "https:") return false;
          if (host !== "github.com" && host !== "www.github.com") return false;
          if (segments.length < 2) return false;
          const owner = segments[0];
          const repo = segments[1].replace(/\.git$/i, "");
          return (
            /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner) &&
            /^[A-Za-z0-9._-]{1,100}$/.test(repo) &&
            repo !== "." &&
            repo !== ".."
          );
        } catch {
          return false;
        }
      },
      {
        message:
          "Enter a full https://github.com/owner/repo URL with a valid owner and repository name",
      }
    ),
  githubToken: z.string().trim().max(500).optional(),
  skipAi: z.boolean().optional().default(false),
  markCompleted: z.boolean().optional().default(true),
});

export const uuidParamSchema = z
  .string()
  .uuid("Invalid project ID format");
