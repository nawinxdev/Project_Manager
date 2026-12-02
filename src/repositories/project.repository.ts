import { getPrisma } from "@/lib/prisma";
import { getMarkdownRelativePath } from "@/lib/markdown";
import type {
  CreateProjectInput,
  ProjectDTO,
  ProjectStatus,
  UpdateProjectInput,
} from "@/types/project";
import type { GithubRepoContext } from "@/lib/github";
import type { GeminiAnalysisResult } from "@/lib/gemini";

const projectInclude = {
  learningGoals: {
    orderBy: { sortOrder: "asc" as const },
  },
  pendingTasks: {
    orderBy: { sortOrder: "asc" as const },
  },
};

type PrismaProjectWithRelations = {
  id: string;
  slug: string;
  title: string;
  status: ProjectStatus;
  overview: string;
  detailedExplanation: string;
  techStack: string[];
  concepts: string[];
  githubUrl: string | null;
  githubOwner: string | null;
  githubRepo: string | null;
  githubAvatarUrl: string | null;
  githubStars: number | null;
  githubForks: number | null;
  githubLanguage: string | null;
  githubLanguages: string[];
  githubTopics: string[];
  githubDefaultBranch: string | null;
  githubAnalyzedAt: Date | null;
  createdAt: Date;
  startedAt: Date | null;
  updatedAt: Date;
  completedAt: Date | null;
  learningGoals: {
    id: string;
    text: string;
    completed: boolean;
    sortOrder: number;
  }[];
  pendingTasks: {
    id: string;
    text: string;
    completed: boolean;
    sortOrder: number;
  }[];
};

function mapToDTO(record: PrismaProjectWithRelations): ProjectDTO {
  return {
    id: record.id,
    slug: record.slug,
    title: record.title,
    status: record.status,
    overview: record.overview,
    detailedExplanation: record.detailedExplanation,
    techStack: record.techStack,
    concepts: record.concepts,
    github:
      record.githubUrl && record.githubOwner && record.githubRepo
        ? {
            url: record.githubUrl,
            owner: record.githubOwner,
            repo: record.githubRepo,
            avatarUrl: record.githubAvatarUrl,
            stars: record.githubStars,
            forks: record.githubForks,
            language: record.githubLanguage,
            languages: record.githubLanguages,
            topics: record.githubTopics,
            defaultBranch: record.githubDefaultBranch,
            analyzedAt: record.githubAnalyzedAt
              ? record.githubAnalyzedAt.toISOString()
              : null,
          }
        : null,
    learningGoals: record.learningGoals.map((g) => ({
      id: g.id,
      text: g.text,
      completed: g.completed,
      sortOrder: g.sortOrder,
    })),
    pendingTasks: record.pendingTasks.map((t) => ({
      id: t.id,
      text: t.text,
      completed: t.completed,
      sortOrder: t.sortOrder,
    })),
    markdownPath: getMarkdownRelativePath(record.slug),
    createdAt: record.createdAt.toISOString(),
    startedAt: record.startedAt ? record.startedAt.toISOString() : null,
    updatedAt: record.updatedAt.toISOString(),
    completedAt: record.completedAt ? record.completedAt.toISOString() : null,
  };
}

function extractProjectNumber(title: string): number | null {
  const match = title.match(/(?:^|\bproject\s*#?\s*)(\d+)/i);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function compareProjectsLowToHigh(a: ProjectDTO, b: ProjectDTO): number {
  const numA = extractProjectNumber(a.title);
  const numB = extractProjectNumber(b.title);

  if (numA !== null && numB !== null && numA !== numB) {
    return numA - numB;
  }
  if (numA !== null && numB === null) return -1;
  if (numA === null && numB !== null) return 1;

  const createdDiff =
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  if (createdDiff !== 0) return createdDiff;

  return a.title.localeCompare(b.title, undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

export class ProjectRepository {
  async findAll(status?: ProjectStatus): Promise<ProjectDTO[]> {
    const prisma = getPrisma();
    const records = await prisma.project.findMany({
      where: status ? { status } : undefined,
      include: projectInclude,
      orderBy: { createdAt: "asc" },
    });
    return records.map(mapToDTO).sort(compareProjectsLowToHigh);
  }

  async findById(id: string): Promise<ProjectDTO | null> {
    const prisma = getPrisma();
    const record = await prisma.project.findUnique({
      where: { id },
      include: projectInclude,
    });
    return record ? mapToDTO(record) : null;
  }

  async slugExists(slug: string): Promise<boolean> {
    const prisma = getPrisma();
    const count = await prisma.project.count({ where: { slug } });
    return count > 0;
  }

  async create(
    slug: string,
    input: CreateProjectInput
  ): Promise<ProjectDTO> {
    const prisma = getPrisma();
    const initialStatus = input.status ?? "planned";
    const record = await prisma.project.create({
      data: {
        slug,
        title: input.title,
        status: initialStatus,
        overview: input.overview ?? "",
        detailedExplanation: input.detailedExplanation ?? "",
        techStack: input.techStack ?? [],
        startedAt: initialStatus === "active" ? new Date() : null,
        concepts: input.concepts ?? [],
        learningGoals: {
          create: input.learningGoals.map((item, idx) => ({
            text: item.text,
            completed: item.completed ?? false,
            sortOrder: idx,
          })),
        },
        pendingTasks: {
          create: input.pendingTasks.map((item, idx) => ({
            text: item.text,
            completed: item.completed ?? false,
            sortOrder: idx,
          })),
        },
      },
      include: projectInclude,
    });
    return mapToDTO(record);
  }

  async update(
    id: string,
    input: UpdateProjectInput,
    existingStartedAt: string | null
  ): Promise<ProjectDTO> {
    const prisma = getPrisma();
    const now = new Date();

    const statusTimestamps: {
      startedAt?: Date | null;
      completedAt?: Date | null;
    } = {};

    if (input.status === "active") {
      if (!existingStartedAt) {
        statusTimestamps.startedAt = now;
      }
      statusTimestamps.completedAt = null;
    } else if (input.status === "completed") {
      if (!existingStartedAt) {
        statusTimestamps.startedAt = now;
      }
      statusTimestamps.completedAt = now;
    } else if (input.status === "planned") {
      statusTimestamps.completedAt = null;
    }

    const record = await prisma.$transaction(async (tx) => {
      if (input.learningGoals) {
        await tx.learningGoal.deleteMany({ where: { projectId: id } });
      }
      if (input.pendingTasks) {
        await tx.pendingTask.deleteMany({ where: { projectId: id } });
      }

      return tx.project.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.status !== undefined
            ? { status: input.status, ...statusTimestamps }
            : {}),
          ...(input.overview !== undefined ? { overview: input.overview } : {}),
          ...(input.detailedExplanation !== undefined
            ? { detailedExplanation: input.detailedExplanation }
            : {}),
          ...(input.techStack !== undefined
            ? { techStack: input.techStack }
            : {}),
          ...(input.concepts !== undefined ? { concepts: input.concepts } : {}),
          ...(input.learningGoals
            ? {
                learningGoals: {
                  create: input.learningGoals.map((item, idx) => ({
                    text: item.text,
                    completed: item.completed,
                    sortOrder: idx,
                  })),
                },
              }
            : {}),
          ...(input.pendingTasks
            ? {
                pendingTasks: {
                  create: input.pendingTasks.map((item, idx) => ({
                    text: item.text,
                    completed: item.completed,
                    sortOrder: idx,
                  })),
                },
              }
            : {}),
        },
        include: projectInclude,
      });
    });

    return mapToDTO(record);
  }

  async saveGithubAnalysis(
    id: string,
    repoContext: GithubRepoContext,
    analysis: GeminiAnalysisResult,
    markCompleted: boolean,
    existingStartedAt: string | null
  ): Promise<ProjectDTO> {
    const prisma = getPrisma();
    const now = new Date();
    const record = await prisma.project.update({
      where: { id },
      data: {
        ...(markCompleted
          ? {
              status: "completed",
              completedAt: now,
              ...(!existingStartedAt ? { startedAt: now } : {}),
            }
          : {}),
        overview: analysis.overview,
        detailedExplanation: analysis.detailedExplanation,
        techStack: analysis.techStack,
        githubUrl: repoContext.url,
        githubOwner: repoContext.owner,
        githubRepo: repoContext.repo,
        githubAvatarUrl: repoContext.avatarUrl,
        githubStars: repoContext.stars,
        githubForks: repoContext.forks,
        githubLanguage: repoContext.language,
        githubLanguages: repoContext.languages,
        githubTopics: repoContext.topics,
        githubDefaultBranch: repoContext.defaultBranch,
        githubAnalyzedAt: now,
      },
      include: projectInclude,
    });
    return mapToDTO(record);
  }

  async delete(id: string): Promise<{ slug: string }> {
    const prisma = getPrisma();
    const deleted = await prisma.project.delete({
      where: { id },
      select: { slug: true },
    });
    return deleted;
  }
}
