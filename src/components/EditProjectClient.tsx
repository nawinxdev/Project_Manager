"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  Circle,
  Lightbulb,
  MessageSquareText,
  Plus,
  Save,
  Trash2,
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { ProjectDTO, ProjectStatus } from "@/types/project";

interface EditableTodo {
  id?: string;
  text: string;
  completed: boolean;
}

interface EditProjectClientProps {
  projectId: string;
}

export function EditProjectClient({ projectId }: EditProjectClientProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [overview, setOverview] = useState("");
  const [techStack, setTechStack] = useState("");
  const [featuresText, setFeaturesText] = useState("");
  const [conceptsText, setConceptsText] = useState("");
  const [todos, setTodos] = useState<EditableTodo[]>([]);
  const [newTodo, setNewTodo] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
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
        setNotFound(true);
        setError(payload.message || "Project not found.");
        return;
      }

      const data = payload.data;
      setTitle(data.title);
      setStatus(data.status);
      setOverview(data.overview);
      setTechStack(data.techStack.join(", "));
      setFeaturesText(data.learningGoals.map((g) => g.text).join("\n"));
      setConceptsText(data.concepts.join("\n"));
      setTodos(
        data.pendingTasks.map((t) => ({
          id: t.id,
          text: t.text,
          completed: t.completed,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  function addTodo() {
    const trimmed = newTodo.trim();
    if (!trimmed) return;
    setTodos((prev) => [...prev, { text: trimmed, completed: false }]);
    setNewTodo("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Project title cannot be empty.");
      return;
    }

    const trimmedFeatures = featuresText.trim();
    const trimmedConcepts = conceptsText.trim();

    const finalTodos = [
      ...todos
        .map((t) => ({ ...t, text: t.text.trim() }))
        .filter((t) => t.text.length > 0),
      ...(newTodo.trim() ? [{ text: newTodo.trim(), completed: false }] : []),
    ];

    const parsedStack = techStack
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    setError(null);

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          status,
          overview: overview.trim(),
          techStack: parsedStack,
          learningGoals: trimmedFeatures
            ? [{ text: trimmedFeatures, completed: false }]
            : [],
          concepts: trimmedConcepts ? [trimmedConcepts] : [],
          pendingTasks: finalTodos,
        }),
      });

      const payload = (await res.json()) as {
        status: string;
        data?: ProjectDTO;
        message?: string;
      };

      if (!res.ok || !payload.data) {
        throw new Error(payload.message || "Could not update project.");
      }

      router.push(`/projects/${projectId}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update project."
      );
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-10">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (notFound) {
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

  return (
    <div className="min-h-screen bg-background pb-16 text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              render={<Link href="/" />}
              nativeButton={false}
            >
              <ArrowLeft data-icon="inline-start" />
              All projects
            </Button>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Edit project
          </h1>
          <p className="text-sm text-muted-foreground">
            Update project details, features, concepts, and todos. Changes sync
            automatically to Supabase and Markdown.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {/* 1. Project Details */}
          <Card>
            <CardHeader>
              <CardTitle>Project details</CardTitle>
              <CardDescription>
                Core metadata shown on the dashboard and project page.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="edit-project-title">
                    Project title
                  </FieldLabel>
                  <Input
                    id="edit-project-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </Field>

                <Field>
                  <FieldLabel>Stage</FieldLabel>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { key: "planned", label: "Planned" },
                        { key: "active", label: "In progress" },
                        { key: "completed", label: "Completed" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setStatus(item.key)}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          status === item.key
                            ? "border-primary bg-secondary text-foreground"
                            : "border-border bg-background text-muted-foreground hover:bg-muted"
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field>
                  <FieldLabel htmlFor="edit-project-overview">
                    Overview
                  </FieldLabel>
                  <Textarea
                    id="edit-project-overview"
                    rows={2}
                    value={overview}
                    onChange={(e) => setOverview(e.target.value)}
                    placeholder="Short summary shown on the dashboard project card"
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="edit-project-stack">
                    Tech stack or topics (comma-separated)
                  </FieldLabel>
                  <Input
                    id="edit-project-stack"
                    type="text"
                    value={techStack}
                    onChange={(e) => setTechStack(e.target.value)}
                    placeholder="Next.js, TypeScript, Prisma, Supabase"
                  />
                </Field>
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
                Share what features you are going to build and learn in this
                project.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Field>
                <FieldLabel htmlFor="edit-features-box" className="sr-only">
                  Features
                </FieldLabel>
                <Textarea
                  id="edit-features-box"
                  rows={4}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  placeholder="Write your notes on the project features..."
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
                Share the engineering concepts, patterns, or topics you plan to
                explore.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Field>
                <FieldLabel htmlFor="edit-concepts-box" className="sr-only">
                  Concepts
                </FieldLabel>
                <Textarea
                  id="edit-concepts-box"
                  rows={4}
                  value={conceptsText}
                  onChange={(e) => setConceptsText(e.target.value)}
                  placeholder="Write your notes on the concepts to learn and apply..."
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
                Track actionable tasks for this project.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {todos.length > 0 && (
                <ul className="flex max-h-60 flex-col gap-1.5 overflow-y-auto pr-1">
                  {todos.map((todo, idx) => (
                    <li
                      key={todo.id ?? `todo-${idx}`}
                      className="flex items-center gap-2"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() =>
                          setTodos((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, completed: !item.completed }
                                : item
                            )
                          )
                        }
                        aria-label="Toggle todo"
                      >
                        {todo.completed ? (
                          <CheckCircle2 className="text-success" />
                        ) : (
                          <Circle className="text-muted-foreground" />
                        )}
                      </Button>
                      <Input
                        type="text"
                        value={todo.text}
                        onChange={(e) =>
                          setTodos((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, text: e.target.value }
                                : item
                            )
                          )
                        }
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() =>
                          setTodos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Delete todo"
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <Input
                  id="edit-add-todo"
                  type="text"
                  value={newTodo}
                  onChange={(e) => setNewTodo(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTodo();
                    }
                  }}
                  placeholder="Add a todo..."
                  className="h-8 text-xs"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addTodo}
                >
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
              render={<Link href={`/projects/${projectId}`} />}
              nativeButton={false}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              <Save data-icon="inline-start" />
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
