"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CheckSquare,
  Database,
  Download,
  ExternalLink,
  FolderGit2,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GithubMark } from "@/components/GithubMark";
import { FinishProjectModal } from "@/components/FinishProjectModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { ProjectDTO, ProjectStatus } from "@/types/project";

type FilterTab = "all" | "planned" | "active" | "completed";

interface HealthState {
  status: string;
  database: string;
  geminiConfigured: boolean;
  message?: string;
}

const STATUS_META: Record<
  ProjectStatus,
  { label: string; variant: "outline" | "secondary" | "default" }
> = {
  planned: { label: "Planned", variant: "outline" },
  active: { label: "In progress", variant: "secondary" },
  completed: { label: "Completed", variant: "default" },
};

export function DashboardClient() {
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthState | null>(null);
  const [tab, setTab] = useState<FilterTab>("all");
  const [deleteTarget, setDeleteTarget] = useState<ProjectDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [modalTarget, setModalTarget] = useState<{
    project: ProjectDTO;
    mode: "finish" | "link";
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [healthRes, projectsRes] = await Promise.all([
        fetch("/api/health", { cache: "no-store" }),
        fetch("/api/projects", { cache: "no-store" }),
      ]);

      const healthJson = (await healthRes.json()) as HealthState;
      setHealth(healthJson);

      if (projectsRes.ok) {
        const projectsJson = (await projectsRes.json()) as {
          status: string;
          data?: ProjectDTO[];
        };
        setProjects(projectsJson.data ?? []);
      } else {
        const errJson = (await projectsRes.json()) as { message?: string };
        setError(errJson.message || "Could not load projects.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reach the server."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function transitionStatus(projectId: string, nextStatus: ProjectStatus) {
    setError(null);
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const payload = (await res.json()) as {
      status: string;
      data?: ProjectDTO;
      message?: string;
    };
    if (!res.ok || !payload.data) {
      setError(payload.message || "Could not update project.");
      return;
    }
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? payload.data! : p))
    );
  }

  async function confirmDeleteProject() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok || res.status === 404) {
        setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        setDeleteTarget(null);
        return;
      }
      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      setError(payload.message || "Could not delete project.");
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete project."
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const plannedCount = projects.filter((p) => p.status === "planned").length;
  const activeCount = projects.filter((p) => p.status === "active").length;
  const completedCount = projects.filter(
    (p) => p.status === "completed"
  ).length;

  const visibleProjects =
    tab === "all" ? projects : projects.filter((p) => p.status === tab);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top workspace header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-secondary text-foreground">
              <FolderGit2 className="size-4 text-primary" />
            </div>
            <div className="flex flex-col">
              <h1 className="text-base font-bold tracking-tight text-foreground">
                Project Manager
              </h1>
              <p className="text-xs text-muted-foreground">
                Engineering notebook and GitHub repository archive
              </p>
            </div>
          </div>

          <Tabs
            value={tab}
            onValueChange={(value) => {
              if (
                value === "all" ||
                value === "planned" ||
                value === "active" ||
                value === "completed"
              ) {
                setTab(value);
              }
            }}
          >
            <TabsList>
              <TabsTrigger value="all">All ({projects.length})</TabsTrigger>
              <TabsTrigger value="planned">
                Planned ({plannedCount})
              </TabsTrigger>
              <TabsTrigger value="active">
                In progress ({activeCount})
              </TabsTrigger>
              <TabsTrigger value="completed">
                Completed ({completedCount})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button render={<Link href="/projects/new" />} nativeButton={false}>
              <Plus data-icon="inline-start" />
              New project
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8">
        {health && health.database !== "connected" && (
          <Alert>
            <Database className="text-warning" />
            <AlertTitle>
              Connect Supabase PostgreSQL to start saving projects
            </AlertTitle>
            <AlertDescription className="flex flex-col gap-1">
              <span>
                Update <code className="font-mono text-xs">.env</code> with your
                Supabase <code className="font-mono text-xs">DATABASE_URL</code>
                , <code className="font-mono text-xs">DIRECT_URL</code>, and{" "}
                <code className="font-mono text-xs">GEMINI_API_KEY</code>.
              </span>
              {health.message && (
                <span className="font-mono text-xs">{health.message}</span>
              )}
            </AlertDescription>
          </Alert>
        )}

        {error && health?.database === "connected" && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <Card key={n} className="p-5">
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </Card>
            ))}
          </div>
        ) : visibleProjects.length === 0 ? (
          <Card className="border-dashed py-14 text-center">
            <CardContent className="flex flex-col items-center gap-3">
              <h2 className="text-lg font-semibold text-foreground">
                {projects.length === 0
                  ? "No projects recorded yet"
                  : "No projects in this stage"}
              </h2>
              <p className="max-w-md text-sm text-muted-foreground">
                {projects.length === 0
                  ? "Create your first project to capture features, concepts, and todos, and analyze finished GitHub repositories."
                  : "Switch tabs or create a new project to populate this view."}
              </p>
              <Button
                className="mt-2"
                render={<Link href="/projects/new" />}
                nativeButton={false}
              >
                <Plus data-icon="inline-start" />
                New project
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleProjects.map((project) => {
              const statusMeta = STATUS_META[project.status];
              const totalTodos = project.pendingTasks.length;
              const doneTodos = project.pendingTasks.filter(
                (t) => t.completed
              ).length;
              const progressPct =
                totalTodos > 0 ? Math.round((doneTodos / totalTodos) * 100) : 0;

              return (
                <Card
                  key={project.id}
                  className="flex flex-col gap-0 py-0 transition-colors hover:ring-primary/40"
                >
                  {/* Card top bar: GitHub logo or status badge + actions menu */}
                  <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border bg-secondary/70 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {project.github ? (
                        <>
                          <GithubMark className="size-4 shrink-0 text-foreground" />
                          <a
                            href={project.github.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate font-mono text-xs font-medium text-foreground hover:text-primary hover:underline"
                            title={`${project.github.owner}/${project.github.repo}`}
                          >
                            {project.github.owner}/{project.github.repo}
                          </a>
                        </>
                      ) : (
                        <>
                          <BookOpen className="size-4 shrink-0 text-primary" />
                          <Badge variant={statusMeta.variant}>
                            {statusMeta.label}
                          </Badge>
                        </>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {project.github && (
                        <>
                          {typeof project.github.stars === "number" && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <Star className="size-3.5 text-warning" />
                              {project.github.stars}
                            </span>
                          )}
                          <a
                            href={project.github.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open on GitHub"
                            className="rounded p-1 text-muted-foreground hover:text-foreground"
                          >
                            <ExternalLink className="size-3.5" />
                          </a>
                        </>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Actions for ${project.title}`}
                            />
                          }
                        >
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-44">
                          <DropdownMenuGroup>
                            {project.status === "planned" && (
                              <DropdownMenuItem
                                onClick={() =>
                                  void transitionStatus(project.id, "active")
                                }
                              >
                                <Play />
                                Start building
                              </DropdownMenuItem>
                            )}
                            {project.status === "active" && (
                              <>
                                <DropdownMenuItem
                                  onClick={() =>
                                    setModalTarget({ project, mode: "link" })
                                  }
                                >
                                  <GithubMark className="size-4" />
                                  {project.github
                                    ? "Sync GitHub"
                                    : "Link GitHub"}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    setModalTarget({ project, mode: "finish" })
                                  }
                                >
                                  <Sparkles />
                                  Finish project
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    void transitionStatus(project.id, "planned")
                                  }
                                >
                                  Move to planned
                                </DropdownMenuItem>
                              </>
                            )}
                            {project.status === "completed" && (
                              <>
                                <DropdownMenuItem
                                  onClick={() =>
                                    void transitionStatus(project.id, "active")
                                  }
                                >
                                  <RotateCcw />
                                  Reopen project
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    setModalTarget({ project, mode: "finish" })
                                  }
                                >
                                  <Sparkles />
                                  {project.github
                                    ? "Re-analyze repo"
                                    : "Link GitHub repo"}
                                </DropdownMenuItem>
                              </>
                            )}
                            <DropdownMenuItem
                              onClick={() => {
                                window.location.href = `/api/projects/${project.id}/markdown`;
                              }}
                            >
                              <Download />
                              Download .md
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                          <DropdownMenuSeparator />
                          <DropdownMenuGroup>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeleteTarget(project)}
                            >
                              <Trash2 />
                              Delete project
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardHeader>

                  {/* Card body: Title, overview, progress counters, tech stack */}
                  <CardContent className="flex flex-1 flex-col gap-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base font-bold tracking-tight">
                        <Link
                          href={`/projects/${project.id}`}
                          className="hover:text-primary focus-visible:outline-none focus-visible:underline"
                        >
                          {project.title}
                        </Link>
                      </CardTitle>
                      {project.github && (
                        <Badge
                          variant={statusMeta.variant}
                          className="shrink-0"
                        >
                          {statusMeta.label}
                        </Badge>
                      )}
                    </div>

                    <p className="flex-1 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                      {project.overview ||
                        "Open this project to manage features, concepts, todos, and technical notes."}
                    </p>

                    {/* Todo progress bar */}
                    <div className="flex flex-col gap-2 pt-1">
                      <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckSquare className="size-3.5 text-success" />
                          {doneTodos}/{totalTodos} todos
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    {project.techStack.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {project.techStack.slice(0, 4).map((tech) => (
                          <Badge key={tech} variant="secondary">
                            {tech}
                          </Badge>
                        ))}
                        {project.techStack.length > 4 && (
                          <Badge variant="outline">
                            +{project.techStack.length - 4}
                          </Badge>
                        )}
                      </div>
                    )}
                  </CardContent>

                  {/* Card footer: Edit page link + Stage CTA */}
                  <CardFooter className="justify-end gap-1.5 px-4 py-2.5 text-xs">
                    <Button
                      variant="outline"
                      size="xs"
                      render={<Link href={`/projects/${project.id}/edit`} />}
                      nativeButton={false}
                    >
                      <Pencil data-icon="inline-start" />
                      Edit
                    </Button>

                    {project.status === "planned" && (
                      <Button
                        size="xs"
                        onClick={() =>
                          void transitionStatus(project.id, "active")
                        }
                      >
                        <Play data-icon="inline-start" />
                        Start
                      </Button>
                    )}
                    {project.status === "active" && (
                      <Button
                        size="xs"
                        onClick={() =>
                          setModalTarget({ project, mode: "finish" })
                        }
                      >
                        <Sparkles data-icon="inline-start" />
                        Finish
                      </Button>
                    )}
                    {project.status === "completed" && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          void transitionStatus(project.id, "active")
                        }
                      >
                        <RotateCcw data-icon="inline-start" />
                        Reopen
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete project</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong className="text-foreground">
                {deleteTarget?.title}
              </strong>
              ? This removes the project from Supabase and deletes{" "}
              <code className="font-mono text-xs">
                {deleteTarget?.markdownPath}
              </code>
              .
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void confirmDeleteProject()}
              disabled={deleting}
            >
              <Trash2 data-icon="inline-start" />
              {deleting ? "Deleting..." : "Delete project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FinishProjectModal
        project={modalTarget?.project ?? null}
        mode={modalTarget?.mode ?? "finish"}
        onClose={() => setModalTarget(null)}
        onCompleted={(updated) => {
          setProjects((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
          if (modalTarget?.mode === "finish") {
            setTab("completed");
          }
        }}
      />
    </div>
  );
}
