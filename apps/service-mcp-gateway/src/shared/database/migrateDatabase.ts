import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../../config/invalidConnectionUrl.ts";
import { grantApplicationRole } from "./grantApplicationRole.ts";
import { migrationLockKey } from "./migrationLockKey.ts";
import { migrationsDirectory } from "./migrationsDirectory.ts";
import { migrationsTable } from "./migrationsTable.ts";
import { readRoleName } from "./readRoleName.ts";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";

/**
 * Brings the `mcp_gateway` schema up to date at start, as the migration
 * role: takes the migration advisory lock (replicas that start together
 * wait for each other), applies the Drizzle migrations not applied yet
 * (forward only) and grants the application role its rights on the tables.
 * The lock ends with the session, also when a step fails.
 */
export async function migrateDatabase(config: Pick<GatewayConfig, "database">): Promise<void> {
  const owner = ownerConnectionOf(config);
  try {
    await owner`select pg_advisory_lock(${migrationLockKey})`;
    await migrate(drizzle({ client: owner }), {
      migrationsFolder: migrationsDirectory,
      migrationsSchema: mcpGatewaySchema.schemaName,
      migrationsTable,
    });
    await grantApplicationRole({ owner, applicationRole: readRoleName(config.database.url) });
    await owner`select pg_advisory_unlock(${migrationLockKey})`;
  } finally {
    await owner.end();
  }
}

/** One connection of the migration role; a URL the driver cannot parse fails without repeating it. */
function ownerConnectionOf(config: Pick<GatewayConfig, "database">): postgres.Sql {
  try {
    return postgres(config.database.ownerUrl, {
      max: 1,
      onnotice: () => {},
      connection: { application_name: "service-mcp-gateway-migrations" },
    });
  } catch {
    throw invalidConnectionUrl("products.mcp-gateway.database.ownerUrl");
  }
}
