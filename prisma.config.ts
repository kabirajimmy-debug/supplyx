import "dotenv/config"
import { defineConfig } from "prisma/config"

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Not env("DATABASE_URL"): that throws when the variable is missing, which
    // would stop `prisma generate` (run on every install and build) on a build
    // machine that has no database address. Only db push / migrate need it.
    url: process.env.DATABASE_URL ?? "",
  },
})
