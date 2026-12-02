import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const PRISMA_SCHEMA_VERSION = "3";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  pgPool?: Pool;
  pgConnectionString?: string;
  prismaSchemaVersion?: string;
};

function createPrismaClient(connectionString: string): {
  prisma: PrismaClient;
  pool: Pool;
} {
  const isSupabaseHost =
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com");

  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ...(isSupabaseHost ? { ssl: { rejectUnauthorized: false } } : {}),
  });

  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  return { prisma, pool };
}

export function getPrisma(): PrismaClient {
  const connectionString = process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env and add your Supabase PostgreSQL connection string."
    );
  }

  // Recreate pool & client if DATABASE_URL or Prisma schema version changed during next dev
  if (
    globalForPrisma.prisma &&
    globalForPrisma.pgConnectionString === connectionString &&
    globalForPrisma.prismaSchemaVersion === PRISMA_SCHEMA_VERSION
  ) {
    return globalForPrisma.prisma;
  }

  if (globalForPrisma.pgPool) {
    void globalForPrisma.pgPool.end().catch(() => {});
  }

  const { prisma, pool } = createPrismaClient(connectionString);
  globalForPrisma.prisma = prisma;
  globalForPrisma.pgPool = pool;
  globalForPrisma.pgConnectionString = connectionString;
  globalForPrisma.prismaSchemaVersion = PRISMA_SCHEMA_VERSION;

  return prisma;
}
