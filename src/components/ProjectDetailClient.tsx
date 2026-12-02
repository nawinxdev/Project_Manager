"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  Circle,
  Copy,
  Download,
  ExternalLink,
  GitFork,
  Lightbulb,
  MessageSquareText,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { GithubMark } from "@/components/GithubMark";
import { FinishProjectModal } from "@/components/FinishProjectModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { ProjectDTO, ProjectStatus } from "@/types/project";

interface ProjectDetailClientProps {
  projectId: string;
}

const STATUS_BADGE: Record<
  ProjectStatus,
  { label: string; variant: "secondary" | "default" | "outline" }
> = {
  planned: { label: "Planned", variant: "outline" },
  active: { label: "In progress", variant: "secondary" },
  completed: { label: "Completed", variant: "default" },
};

export function ProjectDetailClient({ projectId }: ProjectDetailClientProps) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<"preview" | "edit">("preview");
  const [overviewDraft, setOverviewDraft] = useState("");
  const [explanationDraft, setExplanationDraft] = useState("");
  const [techStackDraft, setTechStackDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [modalMode, setModalMode] = useState<"finish" | "link" | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [editingFeatures, setEditingFeatures] = useState(false);
  const [featuresDraft, setFeaturesDraft] = useState("");
  const [editingConcepts, setEditingConcepts] = useState(false);
  const [conceptsDraft, setConceptsDraft] = useState("");

  const [newTodo, setNewTodo] = useState("");
  const [editingTodo, setEditingTodo] = useState<{
    id: string;
    text: string;
  } | null>(null);

  const syncDrafts = useCallback((data: ProjectDTO) => {
    setOverviewDraft(data.overview);
    setExplanationDraft(data.detailedExplanation);
    setTechStackDraft(data.techStack.join(", "));
    setFeaturesDraft(data.learningGoals.map((g) => g.text).join("\n"));
    setConceptsDraft(data.concepts.join("\n"));
  }, []);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        cache: "no-store",
      });
      const payload = (await res.json()) as {
        status: string;
        data?: ProjectDTO;
        message?: string;
      };
      if (!res.ok || !payload.data) {
        throw new Error(payload.message || "Project not found.");
      }
      setProject(payload.data);
      syncDrafts(payload.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load project.");
    } finally {
      setLoading(false);
    }
  }, [projectId, syncDrafts]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  async function saveChanges(patch: Record<string, unknown>) {
    if (!project) return false;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = (await res.json()) as {
        status: string;
        data?: ProjectDTO;
        message?: string;
      };
      if (!res.ok || !payload.data) {
        throw new Error(payload.message || "Could not save changes.");
      }
      setProject(payload.data);
      syncDrafts(payload.data);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDossier(e: React.FormEvent) {
    e.preventDefault();
    const parsedStack = techStackDraft
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const ok = await saveChanges({
      overview: overviewDraft,
      detailedExplanation: explanationDraft,
      techStack: parsedStack,
    });
    if (ok) {
      setMode("preview");
    }
  }

  async function handleSaveFeatures() {
    const trimmed = featuresDraft.trim();
    const ok = await saveChanges({
      learningGoals: trimmed ? [{ text: trimmed, completed: false }] : [],
    });
    if (ok) {
      setEditingFeatures(false);
    }
  }

  async function handleSaveConcepts() {
    const trimmed = conceptsDraft.trim();
    const ok = await saveChanges({
      concepts: trimmed ? [trimmed] : [],
    });
    if (ok) {
      setEditingConcepts(false);
    }
  }

  async function toggleTodo(itemId: string) {
    if (!project) return;
    const nextList = project.pendingTasks.map((item) => ({
      id: item.id,
      text: item.text,
      completed: item.id === itemId ? !item.completed : item.completed,
    }));
    await saveChanges({ pendingTasks: nextList });
  }

  async function addTodo() {
    if (!project) return;
    const text = newTodo.trim();
    if (!text) return;
    const nextList = [
      ...project.pendingTasks.map((item) => ({
        id: item.id,
        text: item.text,
        completed: item.completed,
      })),
      { text, completed: false },
    ];
    setNewTodo("");
    await saveChanges({ pendingTasks: nextList });
  }

  async function saveTodoEdit() {
    if (!project || !editingTodo) return;
    const trimmed = editingTodo.text.trim();
    if (!trimmed) {
      setEditingTodo(null);
      return;
    }
    const nextList = project.pendingTasks.map((item) => ({
      id: item.id,
      text: item.id === editingTodo.id ? trimmed : item.text,
      completed: item.completed,
    }));
    setEditingTodo(null);
    await saveChanges({ pendingTasks: nextList });
  }

  async function deleteTodo(itemId: string) {
    if (!project) return;
    const nextList = project.pendingTasks
      .filter((item) => item.id !== itemId)
      .map((item) => ({
        id: item.id,
        text: item.text,
        completed: item.completed,
      }));
    await saveChanges({ pendingTasks: nextList });
  }

  async function handleCopyMarkdown() {
    if (!project) return;
    const res = await fetch(`/api/projects/${project.id}/markdown`);
    if (!res.ok) return;
    const text = await res.text();
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function confirmDeleteProject() {
    if (!project || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
      });
      if (res.ok || res.status === 404) {
        setDeleteDialogOpen(false);
        router.replace("/");
        router.refresh();
        return;
      }
      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      setError(payload.message || "Could not delete project.");
      setDeleteDialogOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete project."
      );
      setDeleteDialogOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-5 py-10">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-14">
        <div>
          <Button
            variant="link"
            className="px-0"
            render={<Link href="/" />}
            nativeButton={false}
          >
            <ArrowLeft data-icon="inline-start" />
            Back to all projects
          </Button>
        </div>
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{error || "Project not found."}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const badge = STATUS_BADGE[project.status];
  const featuresContent = project.learningGoals
    .map((g) => g.text)
    .join("\n")
    .trim();
  const conceptsContent = project.concepts.join("\n").trim();
  const doneTodos = project.pendingTasks.filter((t) => t.completed).length;

  return (
    <div className="min-h-screen bg-background pb-16 text-foreground">
      {/* Sticky header with stage-aware lifecycle actions + Edit + ThemeToggle */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <Button
            variant="ghost"
            size="sm"
            render={<Link href="/" />}
            nativeButton={false}
          >
            <ArrowLeft data-icon="inline-start" />
            All projects
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeToggle />
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/projects/${project.id}/edit`} />}
              nativeButton={false}
            >
              <Pencil data-icon="inline-start" />
              Edit project
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleCopyMarkdown()}
            >
              {copied ? (
                <Check data-icon="inline-start" className="text-success" />
              ) : (
                <Copy data-icon="inline-start" />
              )}
              {copied ? "Copied" : "Copy Markdown"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={<a href={`/api/projects/${project.id}/markdown`} />}
              nativeButton={false}
            >
              <Download data-icon="inline-start" />
              Download .md
            </Button>

            {project.status === "planned" && (
              <Button
                size="sm"
                onClick={() => void saveChanges({ status: "active" })}
                disabled={saving}
              >
                <Play data-icon="inline-start" />
                Start building
              </Button>
            )}

            {project.status === "active" && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setModalMode("link")}
                >
                  <GithubMark className="size-3.5" />
                  {project.github ? "Sync GitHub" : "Link GitHub"}
                </Button>
                <Button size="sm" onClick={() => setModalMode("finish")}>
                  <Sparkles data-icon="inline-start" />
                  Finish project
                </Button>
              </>
            )}

            {project.status === "completed" && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void saveChanges({ status: "active" })}
                  disabled={saving}
                >
                  <RotateCcw data-icon="inline-start" />
                  Reopen project
                </Button>
                <Button size="sm" onClick={() => setModalMode("finish")}>
                  <Sparkles data-icon="inline-start" />
                  {project.github ? "Re-analyze repo" : "Link GitHub repo"}
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-5 py-8">
        {error && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Dossier summary header */}
        <Card className="gap-0 py-0">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/70 px-6 py-4">
            <div className="flex items-center gap-2.5">
              {project.github ? (
                <>
                  <GithubMark className="size-5 text-foreground" />
                  <a
                    href={project.github.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-sm font-medium text-foreground hover:text-primary hover:underline"
                  >
                    {project.github.owner}/{project.github.repo}
                    <ExternalLink className="size-3.5" />
                  </a>
                </>
              ) : (
                <>
                  <BookOpen className="size-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    No GitHub repository linked
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {project.github && (
                <>
                  {project.github.language && (
                    <span className="font-medium text-foreground">
                      {project.github.language}
                    </span>
                  )}
                  {typeof project.github.stars === "number" && (
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Star className="size-3.5 text-warning" />
                      {project.github.stars}
                    </span>
                  )}
                  {typeof project.github.forks === "number" && (
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <GitFork className="size-3.5" />
                      {project.github.forks}
                    </span>
                  )}
                </>
              )}
              <Badge variant={badge.variant}>{badge.label}</Badge>
            </div>
          </CardHeader>

          <CardContent className="flex flex-col gap-4 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {project.title}
                </h1>
                <p className="font-mono text-xs text-muted-foreground">
                  Synced file: {project.markdownPath}
                </p>
              </div>
              {savedNotice && (
                <Badge variant="secondary" className="gap-1 text-success">
                  <Check className="size-3.5" />
                  Saved to Supabase and .md
                </Badge>
              )}
            </div>

            {project.overview && (
              <p className="max-w-[72ch] text-base leading-relaxed text-muted-foreground">
                {project.overview}
              </p>
            )}

            {project.techStack.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {project.techStack.map((tech) => (
                  <Badge key={tech} variant="secondary">
                    {tech}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 1. Features (comment box only) */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquareText className="size-4 text-primary" />
                <CardTitle className="text-sm font-semibold">
                  Features
                </CardTitle>
              </div>
              {!editingFeatures && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setFeaturesDraft(featuresContent);
                    setEditingFeatures(true);
                  }}
                >
                  <Pencil data-icon="inline-start" />
                  Edit
                </Button>
              )}
            </div>
            <CardDescription>
              Notes on the features you are going to build and learn in this
              project.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {editingFeatures ? (
              <div className="flex flex-col gap-3">
                <Textarea
                  rows={4}
                  value={featuresDraft}
                  onChange={(e) => setFeaturesDraft(e.target.value)}
                  placeholder="Write your notes on the project features..."
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setFeaturesDraft(featuresContent);
                      setEditingFeatures(false);
                    }}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSaveFeatures()}
                    disabled={saving}
                  >
                    <Save data-icon="inline-start" />
                    {saving ? "Saving..." : "Save"}
                  </Button>
                </div>
              </div>
            ) : featuresContent ? (
              <div className="rounded-lg border border-border border-l-2 border-l-primary bg-muted/35 px-4 py-3 text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">
                {featuresContent}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No feature notes shared yet. Click{" "}
                <strong className="text-foreground">Edit</strong> to add notes.
              </p>
            )}
          </CardContent>
        </Card>

        {/* 2. Concepts (comment box only, below Features) */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="size-4 text-primary" />
                <CardTitle className="text-sm font-semibold">
                  Concepts
                </CardTitle>
              </div>
              {!editingConcepts && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setConceptsDraft(conceptsContent);
                    setEditingConcepts(true);
                  }}
                >
                  <Pencil data-icon="inline-start" />
                  Edit
                </Button>
              )}
            </div>
            <CardDescription>
              Notes on the core concepts, patterns, and topics to explore in
              this project.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {editingConcepts ? (
              <div className="flex flex-col gap-3">
                <Textarea
                  rows={4}
                  value={conceptsDraft}
                  onChange={(e) => setConceptsDraft(e.target.value)}
                  placeholder="Write your notes on the concepts to learn and apply..."
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setConceptsDraft(conceptsContent);
                      setEditingConcepts(false);
                    }}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSaveConcepts()}
                    disabled={saving}
                  >
                    <Save data-icon="inline-start" />
                    {saving ? "Saving..." : "Save"}
                  </Button>
                </div>
              </div>
            ) : conceptsContent ? (
              <div className="rounded-lg border border-border border-l-2 border-l-primary bg-muted/35 px-4 py-3 text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words">
                {conceptsContent}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No concept notes shared yet. Click{" "}
                <strong className="text-foreground">Edit</strong> to add notes.
              </p>
            )}
          </CardContent>
        </Card>

        {/* 3. Todo list (below Concepts) */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckSquare className="size-4 text-primary" />
                <CardTitle className="text-sm font-semibold">
                  Todo list
                </CardTitle>
              </div>
              <Badge variant="secondary">
                {doneTodos}/{project.pendingTasks.length}
              </Badge>
            </div>
            <CardDescription>
              Track actionable tasks as you build this project.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-3">
            {project.pendingTasks.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No todos recorded yet.
              </p>
            ) : (
              <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
                {project.pendingTasks.map((item) => {
                  const isEditing = editingTodo?.id === item.id;

                  if (isEditing) {
                    return (
                      <li key={item.id} className="flex items-center gap-1.5">
                        <Input
                          type="text"
                          value={editingTodo.text}
                          onChange={(e) =>
                            setEditingTodo({
                              ...editingTodo,
                              text: e.target.value,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void saveTodoEdit();
                            } else if (e.key === "Escape") {
                              setEditingTodo(null);
                            }
                          }}
                          className="h-8 text-xs"
                          autoFocus
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon-xs"
                          onClick={() => void saveTodoEdit()}
                          aria-label="Save todo"
                        >
                          <Check />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setEditingTodo(null)}
                          aria-label="Cancel edit"
                        >
                          <X />
                        </Button>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={item.id}
                      className="group flex items-start justify-between gap-2 rounded-md border border-transparent px-1.5 py-1 hover:border-border hover:bg-muted/40"
                    >
                      <button
                        type="button"
                        onClick={() => void toggleTodo(item.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left text-sm transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {item.completed ? (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                        ) : (
                          <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span
                          className={cn(
                            "break-words",
                            item.completed
                              ? "line-through text-muted-foreground"
                              : "text-foreground"
                          )}
                        >
                          {item.text}
                        </span>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() =>
                            setEditingTodo({ id: item.id, text: item.text })
                          }
                          aria-label="Edit todo"
                          title="Edit todo"
                        >
                          <Pencil />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => void deleteTodo(item.id)}
                          aria-label="Delete todo"
                          title="Delete todo"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex gap-2 pt-1">
              <Input
                type="text"
                value={newTodo}
                onChange={(e) => setNewTodo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addTodo();
                  }
                }}
                placeholder="Add a todo..."
                className="h-8 text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void addTodo()}
                disabled={saving}
              >
                <Plus data-icon="inline-start" />
                Add
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Stored Project Explanation (Preview / Edit Markdown) */}
        <Card className="gap-0 py-0">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/70 px-6 py-3.5">
            <CardTitle className="text-sm font-semibold">
              Project explanation
            </CardTitle>
            <Tabs
              value={mode}
              onValueChange={(value) => {
                if (value === "preview" || value === "edit") setMode(value);
              }}
            >
              <TabsList>
                <TabsTrigger value="preview">Preview</TabsTrigger>
                <TabsTrigger value="edit">Edit text</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>

          <CardContent className="p-6">
            {mode === "preview" ? (
              project.detailedExplanation.trim() ? (
                <div className="dossier-prose">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {project.detailedExplanation}
                  </ReactMarkdown>
                </div>
              ) : (
                <p className="py-6 text-sm text-muted-foreground">
                  No explanation stored yet. Link a GitHub repository to
                  generate an AI dossier with Gemini, or switch to{" "}
                  <strong className="text-foreground">Edit text</strong> to
                  write your own notes.
                </p>
              )
            ) : (
              <form
                onSubmit={handleSaveDossier}
                className="flex flex-col gap-4"
              >
                <FieldGroup className="gap-4">
                  <Field>
                    <FieldLabel htmlFor="overview-edit">
                      Short overview (shown on dashboard card)
                    </FieldLabel>
                    <Textarea
                      id="overview-edit"
                      rows={3}
                      value={overviewDraft}
                      onChange={(e) => setOverviewDraft(e.target.value)}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="tech-stack-edit">
                      Tech stack or topics (comma-separated)
                    </FieldLabel>
                    <Input
                      id="tech-stack-edit"
                      type="text"
                      value={techStackDraft}
                      onChange={(e) => setTechStackDraft(e.target.value)}
                      placeholder="Next.js, TypeScript, Prisma, Supabase, Tailwind CSS"
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="explanation-edit">
                      Detailed project explanation (Markdown)
                    </FieldLabel>
                    <Textarea
                      id="explanation-edit"
                      rows={14}
                      value={explanationDraft}
                      onChange={(e) => setExplanationDraft(e.target.value)}
                      className="font-mono leading-relaxed"
                    />
                  </Field>
                </FieldGroup>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      syncDrafts(project);
                      setMode("preview");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={saving}>
                    <Save data-icon="inline-start" />
                    {saving ? "Saving..." : "Save changes"}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Danger zone */}
        <div className="flex justify-end pt-2">
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteDialogOpen(true)}
            disabled={deleting}
          >
            <Trash2 data-icon="inline-start" />
            {deleting ? "Deleting..." : "Delete project"}
          </Button>
        </div>
      </main>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(nextOpen) => {
          if (!deleting) setDeleteDialogOpen(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete project</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <strong className="text-foreground">{project.title}</strong>? This
              removes the project from Supabase and deletes{" "}
              <code className="font-mono text-xs">{project.markdownPath}</code>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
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
        project={modalMode ? project : null}
        mode={modalMode ?? "finish"}
        onClose={() => setModalMode(null)}
        onCompleted={(updated) => {
          setProject(updated);
          syncDrafts(updated);
        }}
      />
    </div>
  );
}
