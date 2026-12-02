import { NextRequest } from "next/server";
import { ApiResponse, handleRouteError } from "@/lib/api-response";
import { analyzeRepoSchema, uuidParamSchema } from "@/lib/validation";
import { projectService } from "@/services/project.service";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const validId = uuidParamSchema.parse(id);
    const body = await request.json();
    const validated = analyzeRepoSchema.parse(body);
    const updated = await projectService.finishAndAnalyzeProject(
      validId,
      validated
    );
    return ApiResponse.success(updated);
  } catch (error) {
    return handleRouteError(error);
  }
}
