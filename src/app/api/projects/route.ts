import { NextRequest } from "next/server";
import { ApiResponse, handleRouteError } from "@/lib/api-response";
import { createProjectSchema } from "@/lib/validation";
import { projectService } from "@/services/project.service";
import type { ProjectStatus } from "@/types/project";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const statusParam = request.nextUrl.searchParams.get("status");
    const status: ProjectStatus | undefined =
      statusParam === "planned" ||
      statusParam === "active" ||
      statusParam === "completed"
        ? statusParam
        : undefined;

    const projects = await projectService.listProjects(status);
    return ApiResponse.success(projects);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = createProjectSchema.parse(body);
    const project = await projectService.createProject(validated);
    return ApiResponse.success(project, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
