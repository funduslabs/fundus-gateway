import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { TestEnvironment } from "./interfaces/TestEnvironment.ts";

/**
 * Empties every table of the gateway's schema but Drizzle's migration
 * journal (`__drizzle_migrations`), as the superuser. One gateway serves
 * every scenario of a Cucumber process: without this, the servers of
 * earlier scenarios, whose stub MCP servers are closed, stay due for a
 * definition check every second and crowd out the current scenario's
 * servers, and the background workers keep working on old rows.
 */
export async function resetGatewayData(environment: Pick<TestEnvironment, "postgres">): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await truncateGatewayTables(environment);
      return;
    } catch (error) {
      // The truncation locks every table at once while the service's background workers run;
      // PostgreSQL ends one side of a deadlock, which is then this one: try again.
      if (attempt >= DEADLOCK_ATTEMPTS || (error as { code?: string }).code !== DEADLOCK_DETECTED)
        throw error;
    }
  }
}

/** PostgreSQL's SQLSTATE `deadlock_detected`. */
const DEADLOCK_DETECTED = "40P01";

/** How often the reset is tried when PostgreSQL resolves a deadlock against it. */
const DEADLOCK_ATTEMPTS = 3;

/** Truncates every table of the gateway's schema but Drizzle's migration journal. */
async function truncateGatewayTables(environment: Pick<TestEnvironment, "postgres">): Promise<void> {
  await useDatabase(environment.postgres.url, async (sql) => {
    const tables = await sql<{ name: string }[]>`
      select format('%I.%I', schemaname, tablename) as name from pg_tables
      where schemaname = 'mcp_gateway' and tablename <> '__drizzle_migrations'`;
    if (tables.length === 0) return;
    await sql.unsafe(`truncate ${tables.map((table) => table.name).join(", ")}`);
  });
}
