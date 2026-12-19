import { attempt, attemptSync, err, type IError, type IResult, ok } from "@fundusstack/core";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import type { GatewayConfig } from "../interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../errors/invalidConnectionUrl.ts";
import { grantApplicationRole } from "./grantApplicationRole.ts";
import type { MigrationInput } from "../interfaces/MigrationInput.ts";
import { migrationLockKey } from "../constants/migrationLockKey.ts";
import { migrationsDirectory } from "../constants/migrationsDirectory.ts";
import { migrationsTable } from "../constants/migrationsTable.ts";
import { readRoleName } from "./readRoleName.ts";
import { mcpGatewaySchema } from "../tables/mcpGatewaySchema.ts";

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
export async function migrateDatabase(input: MigrationInput): Promise<IResult<void, IError>> {
  const connected = ownerConnectionOf(input.config);
  if (!connected.isOk) return connected;
  const owner = connected.value;
  const stop = (): void => {
    void owner.end({ timeout: 0 });
  };
  input.signal.addEventListener("abort", stop, { once: true });
  const migrated = await attempt(async () => {
    await owner`select pg_advisory_lock(${migrationLockKey})`;
    await migrate(drizzle({ client: owner }), {
      migrationsFolder: migrationsDirectory,
      migrationsSchema: mcpGatewaySchema.schemaName,
      migrationsTable,
    });
    await grantApplicationRole({ owner, applicationRole: readRoleName(input.config.database.url) });
    await owner`select pg_advisory_unlock(${migrationLockKey})`;
  });
  input.signal.removeEventListener("abort", stop);
  await attempt(() => owner.end({ timeout: 5 }));
  return migrated.isOk
    ? ok(undefined)
    : err({ code: "internal", detail: "The database could not be migrated.", cause: migrated.error });
}

/** The pool of the migration role; a URL the driver cannot parse fails without repeating it. */
function ownerConnectionOf(config: Pick<GatewayConfig, "database">): IResult<postgres.Sql, IError> {
  const connected = attemptSync(() =>
    postgres(config.database.ownerUrl, {
      max: 1,
      onnotice: () => {},
      connection: { application_name: "service-mcp-gateway-migrations" },
    }),
  );
  return connected.isOk ? connected : err(invalidConnectionUrl("products.mcp-gateway.database.ownerUrl"));
}
