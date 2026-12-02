import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const databaseConfigured = Boolean(process.env.DATABASE_URL?.trim());

  if (!databaseConfigured) {
    return NextResponse.json({
      status: "degraded",
      database: "not_configured",
      geminiConfigured,
      message: "Set DATABASE_URL in .env to connect to Supabase PostgreSQL.",
    });
  }

  try {
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      geminiConfigured,
    });
  } catch (error) {
    console.error("[Health Check Error]", error);
    const detail =
      process.env.NODE_ENV !== "production" && error instanceof Error
        ? error.message
        : "Database connection failed";
    return NextResponse.json(
      {
        status: "error",
        database: "unreachable",
        geminiConfigured,
        message: detail,
      },
      { status: 503 }
    );
  }
}
