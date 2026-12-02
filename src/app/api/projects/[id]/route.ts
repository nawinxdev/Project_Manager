import { NextRequest } from "next/server";
import { ApiResponse, handleRouteError } from "@/lib/api-response";
import { updateProjectSchema, uuidParamSchema } from "@/lib/validation";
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
    return ApiResponse.success(project);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = uuidParamSchema.parse(id);
    const body = await request.json();
    const validated = updateProjectSchema.parse(body);
    const updated = await projectService.updateProject(validId, validated);
    return ApiResponse.success(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = uuidParamSchema.parse(id);
    await projectService.deleteProject(validId);
    return ApiResponse.success({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
