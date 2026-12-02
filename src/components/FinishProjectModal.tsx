"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { GithubMark } from "@/components/GithubMark";
import type { ProjectDTO } from "@/types/project";

interface FinishProjectModalProps {
  project: ProjectDTO | null;
  mode?: "finish" | "link";
  onClose: () => void;
  onCompleted: (updated: ProjectDTO) => void;
}

export function FinishProjectModal({
  project,
  mode = "finish",
  onClose,
  onCompleted,
}: FinishProjectModalProps) {
  const [finishTab, setFinishTab] = useState<"github" | "local">("github");
  const [githubUrl, setGithubUrl] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [showToken, setShowToken] = useState(false);

  const [localOverview, setLocalOverview] = useState("");
  const [localTechStack, setLocalTechStack] = useState("");

  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [allowFallback, setAllowFallback] = useState(false);

  useEffect(() => {
    if (!project) return;
    setFinishTab("github");
    setGithubUrl(project.github?.url ?? "");
    setGithubToken("");
    setShowToken(false);
    setLocalOverview(project.overview ?? "");
    setLocalTechStack(project.techStack.join(", "));
    setError(null);
    setAllowFallback(false);
    setStatusText("");
  }, [project, mode]);

  const isLinkOnly = mode === "link";

  async function runGithubAnalysis(skipAi: boolean) {
    if (!project) return;
    const trimmedUrl = githubUrl.trim();
    if (!trimmedUrl) {
      setError("Enter your GitHub repository URL.");
      return;
    }

    setLoading(true);
    setError(null);
    setAllowFallback(false);
    setStatusText(
      skipAi
        ? "Fetching repository metadata and syncing Markdown..."
        : isLinkOnly
          ? "Linking GitHub repository and analyzing with Gemini..."
          : "Fetching GitHub repository and analyzing with Gemini..."
    );

    try {
      const res = await fetch(`/api/projects/${project.id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          githubUrl: trimmedUrl,
          ...(githubToken.trim() ? { githubToken: githubToken.trim() } : {}),
          skipAi,
          markCompleted: !isLinkOnly,
        }),
      });

      const payload = (await res.json()) as {
        status: string;
        data?: ProjectDTO;
        message?: string;
      };

      if (!res.ok || !payload.data) {
        if (res.status === 503 || res.status === 502) {
          setAllowFallback(true);
        }
        throw new Error(
          payload.message || "Could not analyze GitHub repository."
        );
      }

      onCompleted(payload.data);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not analyze repository."
      );
    } finally {
      setLoading(false);
      setStatusText("");
    }
  }

  async function runLocalFinish(e: React.FormEvent) {
    e.preventDefault();
    if (!project) return;

    setLoading(true);
    setError(null);
    setStatusText("Archiving project and syncing Markdown...");

    const parsedStack = localTechStack
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "completed",
          overview:
            localOverview.trim() ||
            project.overview ||
            `Completed local study archive for ${project.title}.`,
          techStack: parsedStack,
        }),
      });

      const payload = (await res.json()) as {
        status: string;
        data?: ProjectDTO;
        message?: string;
      };

      if (!res.ok || !payload.data) {
        throw new Error(payload.message || "Could not complete project.");
      }

      onCompleted(payload.data);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not complete project."
      );
    } finally {
      setLoading(false);
      setStatusText("");
    }
  }

  return (
    <Dialog
      open={Boolean(project)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !loading) onClose();
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-y-auto p-6 sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            {finishTab === "github" || isLinkOnly ? (
              <GithubMark className="size-5 text-foreground" />
            ) : (
              <BookOpen className="size-5 text-foreground" />
            )}
            <DialogTitle>
              {isLinkOnly ? "Link GitHub repository" : "Finish project"}
            </DialogTitle>
          </div>
          <DialogDescription>{project?.title}</DialogDescription>
        </DialogHeader>

        {!isLinkOnly && (
          <Tabs
            value={finishTab}
            onValueChange={(value) => {
              if (value === "github" || value === "local") {
                setFinishTab(value);
                setError(null);
              }
            }}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="github" disabled={loading}>
                <GithubMark className="size-3.5" />
                With GitHub repo
              </TabsTrigger>
              <TabsTrigger value="local" disabled={loading}>
                <BookOpen className="size-3.5" />
                Without GitHub (study)
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}

        {finishTab === "github" || isLinkOnly ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runGithubAnalysis(false);
            }}
            className="flex flex-col gap-4"
          >
            <p className="text-sm text-muted-foreground leading-relaxed">
              {isLinkOnly
                ? "Connect your GitHub repository while keeping this project In progress. Gemini will generate an initial overview and technical explanation saved to Markdown."
                : "Paste your GitHub repository URL. Gemini will inspect the README, file tree, languages, and manifest to generate a project overview, tech stack, and detailed explanation saved to Markdown."}
            </p>

            <FieldGroup className="gap-3">
              <Field>
                <FieldLabel htmlFor="github-url-input">
                  GitHub repository URL
                </FieldLabel>
                <Input
                  id="github-url-input"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username/repository"
                  disabled={loading}
                  className="font-mono"
                  autoFocus
                />
              </Field>

              <Field>
                <div>
                  <Button
                    type="button"
                    variant="link"
                    size="xs"
                    className="h-auto p-0"
                    onClick={() => setShowToken((prev) => !prev)}
                  >
                    {showToken
                      ? "Hide private repository token"
                      : "Private repository? Add optional GitHub token"}
                  </Button>
                </div>
                {showToken && (
                  <Input
                    type="password"
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    placeholder="ghp_... (never stored in database)"
                    disabled={loading}
                    className="font-mono"
                  />
                )}
              </Field>
            </FieldGroup>

            {loading && statusText && (
              <Alert>
                <Loader2 className="animate-spin text-primary" />
                <AlertDescription>{statusText}</AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription className="flex flex-col gap-2">
                  <span>{error}</span>
                  {allowFallback && (
                    <div>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => void runGithubAnalysis(true)}
                        disabled={loading}
                      >
                        Save repo without AI analysis
                      </Button>
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                ) : (
                  <Sparkles data-icon="inline-start" />
                )}
                {loading
                  ? "Analyzing..."
                  : isLinkOnly
                    ? "Link & analyze repo"
                    : "Analyze & finish"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form onSubmit={runLocalFinish} className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Archive this project as completed without a GitHub repository.
              Great for system design notes, courses, or local experiments. You
              can still link a repo later.
            </p>

            <FieldGroup className="gap-3">
              <Field>
                <FieldLabel htmlFor="local-overview-input">
                  Short project overview
                </FieldLabel>
                <Textarea
                  id="local-overview-input"
                  rows={3}
                  value={localOverview}
                  onChange={(e) => setLocalOverview(e.target.value)}
                  placeholder="Summarize what you built or learned (shown on the completed grid card)"
                  disabled={loading}
                  autoFocus
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="local-stack-input">
                  Topics or tech stack (comma-separated)
                </FieldLabel>
                <Input
                  id="local-stack-input"
                  type="text"
                  value={localTechStack}
                  onChange={(e) => setLocalTechStack(e.target.value)}
                  placeholder="e.g. Distributed Systems, Caching, Load Balancing"
                  disabled={loading}
                />
              </Field>
            </FieldGroup>

            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                ) : (
                  <CheckCircle2 data-icon="inline-start" />
                )}
                {loading ? "Saving..." : "Mark completed"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
