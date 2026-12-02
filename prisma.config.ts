import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Prefer DIRECT_URL (port 5432) for Prisma CLI migrations on Supabase; fall back to DATABASE_URL
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
