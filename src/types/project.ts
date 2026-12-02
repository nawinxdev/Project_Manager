export type ProjectStatus = "planned" | "active" | "completed";

export interface ChecklistItemDTO {
  id: string;
  text: string;
  completed: boolean;
  sortOrder: number;
}

export interface GithubRepoDTO {
  url: string;
  owner: string;
  repo: string;
  avatarUrl: string | null;
  stars: number | null;
  forks: number | null;
  language: string | null;
  languages: string[];
  topics: string[];
  defaultBranch: string | null;
  analyzedAt: string | null;
}

export interface ProjectDTO {
  id: string;
  slug: string;
  title: string;
  status: ProjectStatus;
  overview: string;
  detailedExplanation: string;
  techStack: string[];
  concepts: string[];
  github: GithubRepoDTO | null;
  learningGoals: ChecklistItemDTO[];
  pendingTasks: ChecklistItemDTO[];
  markdownPath: string;
  createdAt: string;
  startedAt: string | null;
  updatedAt: string;
  completedAt: string | null;
}

export interface CreateProjectInput {
  title: string;
  status?: "planned" | "active";
  overview?: string;
  detailedExplanation?: string;
  techStack?: string[];
  concepts?: string[];
  learningGoals: { text: string; completed?: boolean }[];
  pendingTasks: { text: string; completed?: boolean }[];
}

export interface ParsedMarkdownProjectDTO {
  title: string;
  overview: string;
  features: string;
  concepts: string;
  todos: string[];
  techStack: string[];
  detailedExplanation: string;
}

export interface UpdateProjectInput {
  title?: string;
  status?: ProjectStatus;
  overview?: string;
  detailedExplanation?: string;
  techStack?: string[];
  concepts?: string[];
  learningGoals?: { id?: string; text: string; completed: boolean }[];
  pendingTasks?: { id?: string; text: string; completed: boolean }[];
}

export interface AnalyzeRepoInput {
  githubUrl: string;
  githubToken?: string;
  skipAi?: boolean;
  markCompleted?: boolean;
}
