import { useDatabase } from "@funduslabs/testing";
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
  await useDatabase(environment.postgres.url, async (sql) => {
    const tables = await sql<{ name: string }[]>`
      select format('%I.%I', schemaname, tablename) as name from pg_tables
      where schemaname = 'mcp_gateway' and tablename <> '__drizzle_migrations'`;
    if (tables.length === 0) return;
    await sql.unsafe(`truncate ${tables.map((table) => table.name).join(", ")}`);
  });
}
