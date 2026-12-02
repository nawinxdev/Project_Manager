import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, ValidationError } from "@/lib/errors";

export const ApiResponse = {
  success<T>(data: T, status = 200) {
    return NextResponse.json({ status: "success", data }, { status });
  },

  error(message: string, status = 500, errors?: unknown) {
    return NextResponse.json(
      {
        status: "error",
        message,
        ...(errors ? { errors } : {}),
      },
      { status }
    );
  },
};

function isPrismaKnownError(
  err: unknown
): err is { code: string; message: string } {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
  );
}

export function handleRouteError(error: unknown) {
  if (error instanceof SyntaxError) {
    return ApiResponse.error("Invalid JSON request body", 400);
  }

  if (error instanceof ZodError) {
    const fieldErrors = error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return ApiResponse.error("Validation failed", 400, fieldErrors);
  }

  if (error instanceof ValidationError) {
    return ApiResponse.error(error.message, error.statusCode, error.errors);
  }

  if (error instanceof AppError) {
    return ApiResponse.error(error.message, error.statusCode);
  }

  if (isPrismaKnownError(error)) {
    if (error.code === "P1000") {
      return ApiResponse.error(
        "Database authentication failed. Check DATABASE_URL in .env and restart the dev server if you recently updated .env.",
        503
      );
    }
    if (error.code === "P1001") {
      return ApiResponse.error(
        "Cannot reach the Supabase PostgreSQL server. Verify DATABASE_URL and your network connection.",
        503
      );
    }
    if (error.code === "P2025") {
      return ApiResponse.error("Project not found", 404);
    }
    if (error.code === "P2002") {
      return ApiResponse.error("A project with that slug already exists", 409);
    }
  }

  console.error("[API Error]", error);

  const message =
    error instanceof Error && process.env.NODE_ENV !== "production"
      ? error.message
      : "Internal server error";

  return ApiResponse.error(message, 500);
}
