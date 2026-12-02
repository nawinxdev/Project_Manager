import { NextRequest, NextResponse } from "next/server";
import { handleRouteError } from "@/lib/api-response";
import { projectToMarkdown } from "@/lib/markdown";
import { uuidParamSchema } from "@/lib/validation";
import { projectService } from "@/services/project.service";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = uuidParamSchema.parse(id);
    const project = await projectService.getProject(validId);
    const markdown = projectToMarkdown(project);
    const safeFilename = `${project.slug.replace(/[^a-zA-Z0-9._-]/g, "_") || "project"}.md`;

    return new NextResponse(markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
