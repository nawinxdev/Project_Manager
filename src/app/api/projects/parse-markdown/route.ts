import { NextRequest } from "next/server";
import { ApiResponse, handleRouteError } from "@/lib/api-response";
import { parseMarkdownProjectsWithGemini } from "@/lib/gemini";
import { parseMarkdownSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = parseMarkdownSchema.parse(body);
    const projects = await parseMarkdownProjectsWithGemini(validated.markdown);
    return ApiResponse.success({ projects });
  } catch (error) {
    return handleRouteError(error);
  }
}
