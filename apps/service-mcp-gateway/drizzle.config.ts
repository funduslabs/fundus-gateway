import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit configuration: `pnpm db:generate` compares the tables in
 * `src/**\/tables/` with `migrations/` and writes the next migration.
 * Forced row-level security is added to each new tenant table by hand.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: [
    "./src/shared/database/mcpGatewaySchema.ts",
    "./src/shared/**/tables/*.ts",
    "./src/modules/**/tables/*.ts",
  ],
  out: "./migrations",
  schemaFilter: ["mcp_gateway"],
});
