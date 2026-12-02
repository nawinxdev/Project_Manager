import { NotFoundError } from "@/lib/errors";
import { fetchRepoContext } from "@/lib/github";
import {
  analyzeRepositoryWithGemini,
  buildFallbackExplanation,
} from "@/lib/gemini";
import {
  deleteProjectMarkdownFile,
  syncProjectMarkdownFile,
} from "@/lib/markdown";
import { ProjectRepository } from "@/repositories/project.repository";
import type {
  AnalyzeRepoInput,
  CreateProjectInput,
  ProjectDTO,
  ProjectStatus,
  UpdateProjectInput,
} from "@/types/project";

function toSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "project";
}

export class ProjectService {
  constructor(private readonly repository = new ProjectRepository()) {}

  private async generateUniqueSlug(title: string): Promise<string> {
    const base = toSlug(title);
    let candidate = base;
    let suffix = 2;
    while (await this.repository.slugExists(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    return candidate;
  }

  async listProjects(status?: ProjectStatus): Promise<ProjectDTO[]> {
    return this.repository.findAll(status);
  }

  async getProject(id: string): Promise<ProjectDTO> {
    const project = await this.repository.findById(id);
    if (!project) {
      throw new NotFoundError("Project not found");
    }
    return project;
  }

  async createProject(input: CreateProjectInput): Promise<ProjectDTO> {
    const slug = await this.generateUniqueSlug(input.title);
    const project = await this.repository.create(slug, input);
    await syncProjectMarkdownFile(project);
    return project;
  }

  async updateProject(
    id: string,
    input: UpdateProjectInput
  ): Promise<ProjectDTO> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError("Project not found");
    }
    const updated = await this.repository.update(
      id,
      input,
      existing.startedAt
    );
    await syncProjectMarkdownFile(updated);
    return updated;
  }

  async finishAndAnalyzeProject(
    id: string,
    input: AnalyzeRepoInput
  ): Promise<ProjectDTO> {
    const project = await this.getProject(id);
    const repoContext = await fetchRepoContext(
      input.githubUrl,
      input.githubToken
    );

    const analysis = input.skipAi
      ? buildFallbackExplanation(project, repoContext)
      : await analyzeRepositoryWithGemini(project, repoContext);

    const markCompleted = input.markCompleted ?? true;
    const updated = await this.repository.saveGithubAnalysis(
      id,
      repoContext,
      analysis,
      markCompleted,
      project.startedAt
    );
    await syncProjectMarkdownFile(updated);
    return updated;
  }

  async deleteProject(id: string): Promise<void> {
    const { slug } = await this.repository.delete(id);
    await deleteProjectMarkdownFile(slug);
  }
}

export const projectService = new ProjectService();
