"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckSquare,
  Lightbulb,
  MessageSquareText,
  Pencil,
  Plus,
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
import type { ProjectDTO } from "@/types/project";

export function NewProjectClient() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [initialStatus, setInitialStatus] = useState<"planned" | "active">(
    "planned"
  );

  const [featuresText, setFeaturesText] = useState("");
  const [conceptsText, setConceptsText] = useState("");

  const [todoInput, setTodoInput] = useState("");
  const [todos, setTodos] = useState<string[]>([]);
  const [editingTodo, setEditingTodo] = useState<{
    index: number;
    value: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          status: initialStatus,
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
            Saved in Supabase PostgreSQL and synced to a local Markdown file.
          </p>
        </div>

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
