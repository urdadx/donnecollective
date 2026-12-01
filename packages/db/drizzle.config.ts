import { defineConfig } from "drizzle-kit";

// Generates SQL only; migrations are applied to D1 with Wrangler (see apps/server).
export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./src/migrations",
  dialect: "sqlite",
});
