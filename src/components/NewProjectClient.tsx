"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Circle,
  FileText,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Pencil,
  Plus,
  Sparkles,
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { ParsedMarkdownProjectDTO, ProjectDTO } from "@/types/project";

export function NewProjectClient() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [initialStatus, setInitialStatus] = useState<"planned" | "active">(
    "planned"
  );
  const [overview, setOverview] = useState("");
  const [techStack, setTechStack] = useState("");
  const [detailedExplanation, setDetailedExplanation] = useState("");

  const [featuresText, setFeaturesText] = useState("");
  const [conceptsText, setConceptsText] = useState("");

  const [todoInput, setTodoInput] = useState("");
  const [todos, setTodos] = useState<string[]>([]);
  const [editingTodo, setEditingTodo] = useState<{
    index: number;
    value: string;
  } | null>(null);

  // Markdown AI import state
  const [markdownInput, setMarkdownInput] = useState("");
  const [analyzingMd, setAnalyzingMd] = useState(false);
  const [mdError, setMdError] = useState<string | null>(null);
  const [mdNotice, setMdNotice] = useState<string | null>(null);
  const [extractedProjects, setExtractedProjects] = useState<
    ParsedMarkdownProjectDTO[]
  >([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [bulkCreating, setBulkCreating] = useState(false);
  const [bulkProgress, setBulkProgress] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function loadParsedProjectIntoForm(parsed: ParsedMarkdownProjectDTO) {
    setTitle(parsed.title);
    setOverview(parsed.overview);
    setTechStack(parsed.techStack.join(", "));
    setDetailedExplanation(parsed.detailedExplanation);
    setFeaturesText(parsed.features);
    setConceptsText(parsed.concepts);
    setTodos(parsed.todos);
    setError(null);
    setMdNotice(
      `Loaded "${parsed.title}" into the form below. Review or edit any field, then click Create project.`
    );
  }

  async function handleAnalyzeMarkdown() {
    const trimmed = markdownInput.trim();
    if (trimmed.length < 10) {
      setMdError("Paste your project or roadmap Markdown before analyzing.");
      return;
    }

    setAnalyzingMd(true);
    setMdError(null);
    setMdNotice(null);
    setExtractedProjects([]);
    setSelectedIndices([]);

    try {
      const res = await fetch("/api/projects/parse-markdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown: trimmed }),
      });

      const payload = (await res.json()) as {
        status: string;
        data?: { projects: ParsedMarkdownProjectDTO[] };
        message?: string;
      };

      if (!res.ok || !payload.data?.projects?.length) {
        throw new Error(
          payload.message || "Could not analyze Markdown with Gemini."
        );
      }

      const found = payload.data.projects;
      if (found.length === 1) {
        loadParsedProjectIntoForm(found[0]);
      } else {
        setExtractedProjects(found);
        setSelectedIndices(found.map((_, i) => i));
        setMdNotice(
          `Gemini extracted ${found.length} projects from your Markdown. Create them all at once or load any single project into the form.`
        );
      }
    } catch (err) {
      setMdError(
        err instanceof Error ? err.message : "Could not analyze Markdown."
      );
    } finally {
      setAnalyzingMd(false);
    }
  }

  function toggleSelectedProject(index: number) {
    setSelectedIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  }

  async function handleBulkCreate() {
    const targets = selectedIndices
      .sort((a, b) => a - b)
      .map((i) => extractedProjects[i])
      .filter(Boolean);

    if (targets.length === 0 || bulkCreating) return;

    setBulkCreating(true);
    setMdError(null);

    try {
      for (let i = 0; i < targets.length; i += 1) {
        const item = targets[i];
        setBulkProgress(`Creating project ${i + 1} of ${targets.length}...`);

        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: item.title,
            status: initialStatus,
            overview: item.overview,
            techStack: item.techStack,
            detailedExplanation: item.detailedExplanation,
            learningGoals: item.features
              ? [{ text: item.features, completed: false }]
              : [],
            concepts: item.concepts ? [item.concepts] : [],
            pendingTasks: item.todos.map((text) => ({
              text,
              completed: false,
            })),
          }),
        });

        if (!res.ok) {
          const errPayload = (await res.json().catch(() => ({}))) as {
            message?: string;
          };
          throw new Error(
            errPayload.message ||
              `Failed while creating "${item.title}" (${i + 1}/${targets.length}).`
          );
        }
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setMdError(
        err instanceof Error ? err.message : "Could not import projects."
      );
      setBulkCreating(false);
      setBulkProgress("");
    }
  }

  function addTodo() {
    const trimmed = todoInput.trim();
    if (!trimmed) return;
    setTodos((prev) => [...prev, trimmed]);
    setTodoInput("");
  }

  function saveTodoEdit() {
    if (!editingTodo) return;
    const trimmed = editingTodo.value.trim();
    if (!trimmed) {
      setEditingTodo(null);
      return;
    }
    setTodos((prev) =>
      prev.map((item, idx) => (idx === editingTodo.index ? trimmed : item))
    );
    setEditingTodo(null);
  }

  function removeTodo(index: number) {
    if (editingTodo?.index === index) {
      setEditingTodo(null);
    }
    setTodos((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Enter a project title to continue.");
      return;
    }

    const trimmedFeatures = featuresText.trim();
    const trimmedConcepts = conceptsText.trim();
    const finalTodos = todoInput.trim() ? [...todos, todoInput.trim()] : todos;
    const parsedStack = techStack
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          status: initialStatus,
          overview: overview.trim(),
          techStack: parsedStack,
          detailedExplanation: detailedExplanation.trim(),
          learningGoals: trimmedFeatures
            ? [{ text: trimmedFeatures, completed: false }]
            : [],
          concepts: trimmedConcepts ? [trimmedConcepts] : [],
          pendingTasks: finalTodos.map((text) => ({ text, completed: false })),
        }),
      });

      const payload = (await res.json()) as {
        status: string;
        data?: ProjectDTO;
        message?: string;
      };

      if (!res.ok || !payload.data) {
        throw new Error(payload.message || "Could not create project.");
      }

      router.push(`/projects/${payload.data.id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create project."
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background pb-16 text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-3.5">
          <Button
            variant="ghost"
            size="sm"
            render={<Link href="/" />}
            nativeButton={false}
          >
            <ArrowLeft data-icon="inline-start" />
            All projects
          </Button>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            New project
          </h1>
          <p className="text-sm text-muted-foreground">
            Paste a Markdown spec or roadmap to auto-categorize with Gemini, or
            fill in the fields manually.
          </p>
        </div>

        {/* 0. Import & Analyze from Markdown (Gemini) */}
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              <CardTitle>Import from Markdown with Gemini</CardTitle>
            </div>
            <CardDescription>
              Paste a single project spec or a multi-project roadmap (.md).
              Gemini will categorize Features, Concepts, Todo list, Tech stack,
              and Project Analysis automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="markdown-import-input" className="sr-only">
                Paste Markdown
              </FieldLabel>
              <Textarea
                id="markdown-import-input"
                rows={5}
                value={markdownInput}
                onChange={(e) => setMarkdownInput(e.target.value)}
                placeholder="Paste your Markdown project or roadmap here..."
                className="font-mono text-xs leading-relaxed"
                disabled={analyzingMd || bulkCreating}
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <FileText className="size-3.5" />
                Supports single projects or full multi-project roadmaps
              </span>
              <div className="flex items-center gap-2">
                {markdownInput.trim() && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setMarkdownInput("");
                      setExtractedProjects([]);
                      setSelectedIndices([]);
                      setMdError(null);
                      setMdNotice(null);
                    }}
                    disabled={analyzingMd || bulkCreating}
                  >
                    Clear
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleAnalyzeMarkdown()}
                  disabled={analyzingMd || bulkCreating}
                >
                  {analyzingMd ? (
                    <Loader2
                      data-icon="inline-start"
                      className="animate-spin"
                    />
                  ) : (
                    <Sparkles data-icon="inline-start" />
                  )}
                  {analyzingMd ? "Analyzing with Gemini..." : "Analyze with Gemini"}
                </Button>
              </div>
            </div>

            {mdError && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{mdError}</AlertDescription>
              </Alert>
            )}

            {mdNotice && (
              <Alert>
                <Sparkles className="text-primary" />
                <AlertDescription>{mdNotice}</AlertDescription>
              </Alert>
            )}

            {extractedProjects.length > 1 && (
              <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    Extracted projects ({selectedIndices.length}/
                    {extractedProjects.length} selected)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() =>
                        setSelectedIndices(
                          selectedIndices.length === extractedProjects.length
                            ? []
                            : extractedProjects.map((_, i) => i)
                        )
                      }
                      disabled={bulkCreating}
                    >
                      {selectedIndices.length === extractedProjects.length
                        ? "Deselect all"
                        : "Select all"}
                    </Button>
                  </div>
                </div>

                <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
                  {extractedProjects.map((item, idx) => {
                    const checked = selectedIndices.includes(idx);
                    const isExpanded = expandedIndex === idx;
                    return (
                      <li
                        key={`extracted-${idx}`}
                        className={cn(
                          "flex flex-col gap-2.5 rounded-md border px-3 py-2.5 text-sm transition-colors",
                          checked
                            ? "border-primary/40 bg-card"
                            : "border-border bg-background/60 opacity-75"
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => toggleSelectedProject(idx)}
                            disabled={bulkCreating}
                            className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                          >
                            {checked ? (
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                            ) : (
                              <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                            )}
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <span className="font-semibold text-foreground">
                                {item.title}
                              </span>
                              {item.overview && (
                                <span className="line-clamp-2 text-xs text-muted-foreground">
                                  {item.overview}
                                </span>
                              )}
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <Badge variant="secondary">
                                  {item.todos.length} todos
                                </Badge>
                                {item.techStack.slice(0, 3).map((tech) => (
                                  <Badge key={tech} variant="outline">
                                    {tech}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              onClick={() =>
                                setExpandedIndex(isExpanded ? null : idx)
                              }
                              disabled={bulkCreating}
                            >
                              {isExpanded ? (
                                <ChevronUp data-icon="inline-start" />
                              ) : (
                                <ChevronDown data-icon="inline-start" />
                              )}
                              {isExpanded ? "Hide" : "Preview"}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={() => loadParsedProjectIntoForm(item)}
                              disabled={bulkCreating}
                            >
                              Load in form
                            </Button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="flex flex-col gap-2.5 border-t border-border pt-2.5 text-xs">
                            {item.features && (
                              <div className="flex flex-col gap-1">
                                <span className="font-semibold text-foreground">
                                  Features
                                </span>
                                <p className="whitespace-pre-wrap rounded border border-border bg-muted/40 p-2 text-muted-foreground">
                                  {item.features}
                                </p>
                              </div>
                            )}
                            {item.concepts && (
                              <div className="flex flex-col gap-1">
                                <span className="font-semibold text-foreground">
                                  Concepts
                                </span>
                                <p className="whitespace-pre-wrap rounded border border-border bg-muted/40 p-2 text-muted-foreground">
                                  {item.concepts}
                                </p>
                              </div>
                            )}
                            {item.todos.length > 0 && (
                              <div className="flex flex-col gap-1">
                                <span className="font-semibold text-foreground">
                                  Todo list ({item.todos.length})
                                </span>
                                <ul className="list-disc pl-4 text-muted-foreground">
                                  {item.todos.map((todo, tIdx) => (
                                    <li key={`preview-todo-${idx}-${tIdx}`}>
                                      {todo}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span>Import stage:</span>
                    <Button
                      type="button"
                      variant={
                        initialStatus === "planned" ? "secondary" : "ghost"
                      }
                      size="xs"
                      onClick={() => setInitialStatus("planned")}
                      disabled={bulkCreating}
                    >
                      Planned
                    </Button>
                    <Button
                      type="button"
                      variant={
                        initialStatus === "active" ? "secondary" : "ghost"
                      }
                      size="xs"
                      onClick={() => setInitialStatus("active")}
                      disabled={bulkCreating}
                    >
                      In progress
                    </Button>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleBulkCreate()}
                    disabled={bulkCreating || selectedIndices.length === 0}
                  >
                    {bulkCreating ? (
                      <Loader2
                        data-icon="inline-start"
                        className="animate-spin"
                      />
                    ) : (
                      <Plus data-icon="inline-start" />
                    )}
                    {bulkCreating
                      ? bulkProgress || "Creating projects..."
                      : `Create ${selectedIndices.length} selected ${selectedIndices.length === 1 ? "project" : "projects"}`}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {/* 1. Project Details */}
          <Card>
            <CardHeader>
              <CardTitle>Project details</CardTitle>
              <CardDescription>
                Give your project a name and choose its starting stage.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="project-title-input">
                    Project title
                  </FieldLabel>
                  <Input
                    id="project-title-input"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Realtime Markdown Collaborator"
                    autoFocus
                  />
                </Field>

                <Field>
                  <FieldLabel>Starting stage</FieldLabel>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setInitialStatus("planned")}
                      className={cn(
                        "flex flex-col gap-0.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        initialStatus === "planned"
                          ? "border-primary bg-secondary text-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <span className="text-xs font-semibold text-foreground">
                        Planned
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Capture features, concepts, and todos first
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInitialStatus("active")}
                      className={cn(
                        "flex flex-col gap-0.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        initialStatus === "active"
                          ? "border-primary bg-secondary text-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <span className="text-xs font-semibold text-foreground">
                        In progress
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Start building right away
                      </span>
                    </button>
                  </div>
                </Field>

                {(overview || techStack || detailedExplanation) && (
                  <>
                    <Field>
                      <FieldLabel htmlFor="project-overview-input">
                        Overview (AI analyzed)
                      </FieldLabel>
                      <Textarea
                        id="project-overview-input"
                        rows={2}
                        value={overview}
                        onChange={(e) => setOverview(e.target.value)}
                        placeholder="Short project summary"
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="project-stack-input">
                        Tech stack (comma-separated)
                      </FieldLabel>
                      <Input
                        id="project-stack-input"
                        type="text"
                        value={techStack}
                        onChange={(e) => setTechStack(e.target.value)}
                        placeholder="Next.js, TypeScript, PostgreSQL, Redis"
                      />
                    </Field>
                  </>
                )}
              </FieldGroup>
            </CardContent>
          </Card>

          {/* 2. Features (comment box only) */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MessageSquareText className="size-4 text-primary" />
                <CardTitle>Features</CardTitle>
              </div>
              <CardDescription>
                Share the features you plan to build and learn in this project.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Field>
                <FieldLabel htmlFor="feature-comment-box" className="sr-only">
                  Features
                </FieldLabel>
                <Textarea
                  id="feature-comment-box"
                  rows={4}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  placeholder="Write your notes on what features you are going to build..."
                />
              </Field>
            </CardContent>
          </Card>

          {/* 3. Concepts (comment box only, below Features) */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Lightbulb className="size-4 text-primary" />
                <CardTitle>Concepts</CardTitle>
              </div>
              <CardDescription>
                Share the engineering concepts, patterns, or topics you want to
                explore.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Field>
                <FieldLabel htmlFor="concept-comment-box" className="sr-only">
                  Concepts
                </FieldLabel>
                <Textarea
                  id="concept-comment-box"
                  rows={4}
                  value={conceptsText}
                  onChange={(e) => setConceptsText(e.target.value)}
                  placeholder="Write your notes on the concepts you want to learn and apply..."
                />
              </Field>
            </CardContent>
          </Card>

          {/* 4. Todo list (below Concepts) */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckSquare className="size-4 text-primary" />
                  <CardTitle>Todo list</CardTitle>
                </div>
                <Badge variant="secondary">{todos.length}</Badge>
              </div>
              <CardDescription>
                Actionable steps to get started on this project.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {todos.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                  {todos.map((item, idx) => {
                    const isEditing = editingTodo?.index === idx;

                    if (isEditing) {
                      return (
                        <li
                          key={`todo-edit-${idx}`}
                          className="flex items-center gap-1.5"
                        >
                          <Input
                            type="text"
                            value={editingTodo.value}
                            onChange={(e) =>
                              setEditingTodo({
                                ...editingTodo,
                                value: e.target.value,
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                saveTodoEdit();
                              } else if (e.key === "Escape") {
                                setEditingTodo(null);
                              }
                            }}
                            autoFocus
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            size="icon-xs"
                            onClick={saveTodoEdit}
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
                        key={`todo-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-sm text-foreground"
                      >
                        <span className="min-w-0 flex-1 break-words">
                          {item}
                        </span>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() =>
                              setEditingTodo({ index: idx, value: item })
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
                            onClick={() => removeTodo(idx)}
                            aria-label="Remove todo"
                            title="Remove todo"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex gap-2">
                <Input
                  id="todo-input"
                  type="text"
                  value={todoInput}
                  onChange={(e) => setTodoInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTodo();
                    }
                  }}
                  placeholder="e.g. Design schema and build CRUD routes"
                />
                <Button type="button" variant="secondary" onClick={addTodo}>
                  <Plus data-icon="inline-start" />
                  Add
                </Button>
              </div>
            </CardContent>
          </Card>

          {error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              render={<Link href="/" />}
              nativeButton={false}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Creating..." : "Create project"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
