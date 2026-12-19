import { attempt, attemptSync, err, type IError, type IResult, ok } from "@fundusstack/core";
import { erasureJournalMigrationSql } from "@fundusstack/pseudonymization";
import postgres from "postgres";
import type { GatewayConfig } from "../interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../errors/invalidConnectionUrl.ts";
import { migrationLockKey } from "../constants/migrationLockKey.ts";
import { readRoleName } from "./readRoleName.ts";
import { erasureJournalSchema } from "../constants/erasureJournalSchema.ts";
import type { JournalIdentity } from "../interfaces/JournalIdentity.ts";
import { pseudonymTablePrefix } from "../constants/pseudonymTablePrefix.ts";

/**
 * Creates the erasure journal at start, as the journal's migration role
 * on one connection: under the migration advisory lock of
 * that database, the schema `mcp_gateway_journal` and, when it is missing,
 * the table of `erasureJournalMigrationSql` with forced row-level security
 * and the rights of the journal's application role, in one transaction.
 * The journal has one table and no migrations of its own yet; a change to
 * it comes with a version table. Stopping the service closes the
 * connection. Returns the database and table it migrated, which the
 * application role must reach (`assertErasureJournal`).
 */
export async function migrateErasureJournal(input: {
  readonly config: Pick<GatewayConfig, "audit">;
  readonly signal: AbortSignal;
}): Promise<IResult<JournalIdentity, IError>> {
  const { erasureJournal } = input.config.audit;
  const migrationSql = erasureJournalMigrationSql({
    schema: erasureJournalSchema,
    prefix: pseudonymTablePrefix,
    applicationRole: readRoleName(erasureJournal.url),
  });
  if (!migrationSql.isOk) return migrationSql;
  const connected = ownerConnectionOf(erasureJournal.ownerUrl);
  if (!connected.isOk) return connected;
  const owner = connected.value;
  const stop = (): void => {
    void owner.end({ timeout: 0 });
  };
  input.signal.addEventListener("abort", stop, { once: true });
  const migrated = await attempt(async () => {
    await owner`select pg_advisory_lock(${migrationLockKey})`;
    const table = `${erasureJournalSchema}.${pseudonymTablePrefix}_erasure`;
    await owner.begin(async (transaction) => {
      await transaction`create schema if not exists ${owner(erasureJournalSchema)}`;
      const [found] = await transaction<
        { exists: boolean }[]
      >`select to_regclass(${table}) is not null as "exists"`;
      if (found?.exists === true) return;
      await transaction.unsafe(migrationSql.value);
    });
    const [identity] = await owner<JournalIdentity[]>`
      select current_database() as "database", to_regclass(${table})::oid::int8::text as "table"`;
    await owner`select pg_advisory_unlock(${migrationLockKey})`;
    return identity;
  });
  input.signal.removeEventListener("abort", stop);
  await attempt(() => owner.end({ timeout: 5 }));
  if (!migrated.isOk) {
    return err({
      code: "internal",
      detail: "The erasure journal could not be migrated.",
      cause: migrated.error,
    });
  }
  if (migrated.value === undefined)
    return err({ code: "internal", detail: "The erasure journal could not be read." });
  return ok(migrated.value);
}

/** The connection of the journal's migration role; a URL the driver cannot parse fails without repeating it. */
function ownerConnectionOf(url: string): IResult<postgres.Sql, IError> {
  const connected = attemptSync(() =>
    postgres(url, {
      max: 1,
      onnotice: () => {},
      connection: { application_name: "service-mcp-gateway-journal-migrations" },
    }),
  );
  return connected.isOk
    ? connected
    : err(invalidConnectionUrl("products.mcp-gateway.audit.erasureJournal.ownerUrl"));
}
