import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../../config/invalidConnectionUrl.ts";
import { grantApplicationRole } from "./grantApplicationRole.ts";
import type { MigrationInput } from "./interfaces/MigrationInput.ts";
import { migrationLockKey } from "./migrationLockKey.ts";
import { migrationsDirectory } from "./migrationsDirectory.ts";
import { migrationsTable } from "./migrationsTable.ts";
import { readRoleName } from "./readRoleName.ts";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";

/**
 * Brings the `mcp_gateway` schema up to date at start, as the migration
 * role, on its one connection (`max: 1`): takes the migration advisory lock
 * (replicas that start together wait for each other), applies the Drizzle
 * migrations not applied yet (forward only, each in a transaction) and
 * grants the application role its rights on the tables. The lock belongs to
 * that session and ends with it, also when a step fails; a dropped
 * connection fails the step in flight, and the attempt is retried. Stopping
 * the service closes the connection, which also ends a wait for the lock.
 */
export async function migrateDatabase(input: MigrationInput): Promise<void> {
  const owner = ownerConnectionOf(input.config);
  const stop = (): void => {
    void owner.end({ timeout: 0 });
  };
  input.signal.addEventListener("abort", stop, { once: true });
  try {
    await owner`select pg_advisory_lock(${migrationLockKey})`;
    await migrate(drizzle({ client: owner }), {
      migrationsFolder: migrationsDirectory,
      migrationsSchema: mcpGatewaySchema.schemaName,
      migrationsTable,
    });
    await grantApplicationRole({ owner, applicationRole: readRoleName(input.config.database.url) });
    await owner`select pg_advisory_unlock(${migrationLockKey})`;
  } finally {
    input.signal.removeEventListener("abort", stop);
    await owner.end({ timeout: 5 });
  }
}

/** The pool of the migration role; a URL the driver cannot parse fails without repeating it. */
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
