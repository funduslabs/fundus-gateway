import { attempt, attemptSync, err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { erasureJournalMigrationSql } from "@fundusstack/server-sdk/pseudonymization";
import postgres from "postgres";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { invalidConnectionUrl } from "../errors/invalidConnectionUrl.ts";
import { MIGRATION_LOCK_KEY } from "../constants/MIGRATION_LOCK_KEY.ts";
import { readRoleName } from "./readRoleName.ts";
import { ERASURE_JOURNAL_SCHEMA } from "../constants/ERASURE_JOURNAL_SCHEMA.ts";
import type { IJournalIdentity } from "../interfaces/IJournalIdentity.ts";
import { PSEUDONYM_TABLE_PREFIX } from "../constants/PSEUDONYM_TABLE_PREFIX.ts";

/**
 * Under the migration advisory lock: the schema and, when it is missing,
 * the journal's table, in one transaction; then reads what was migrated.
 *
 * @param owner - The connection of the journal's migration role.
 * @param migrationSql - The statements that create the table.
 * @returns The journal's database and table, `undefined` when they could not be read; rejects on a failure.
 */
async function migrateOn(owner: postgres.Sql, migrationSql: string): Promise<IJournalIdentity | undefined> {
  await owner`select pg_advisory_lock(${MIGRATION_LOCK_KEY})`;
  const table = `${ERASURE_JOURNAL_SCHEMA}.${PSEUDONYM_TABLE_PREFIX}_erasure`;
  await owner.begin(async (transaction) => {
    await transaction`create schema if not exists ${owner(ERASURE_JOURNAL_SCHEMA)}`;
    const [found] = await transaction<
      { hasTable: boolean }[]
    >`select to_regclass(${table}) is not null as "hasTable"`;
    if (found?.hasTable === true) return;
    await transaction.unsafe(migrationSql);
  });
  const [identity] = await owner<IJournalIdentity[]>`
    select current_database() as "database", to_regclass(${table})::oid::int8::text as "table"`;
  await owner`select pg_advisory_unlock(${MIGRATION_LOCK_KEY})`;
  return identity;
}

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
 *
 * @param input - The configuration with the journal's URLs and the signal that stops the service.
 * @returns The journal's database and table, or the error of the step that failed.
 */
export async function migrateErasureJournal(input: {
  readonly config: Pick<IGatewayConfig, "audit">;
  readonly signal: AbortSignal;
}): Promise<IResult<IJournalIdentity, IError>> {
  const { erasureJournal } = input.config.audit;
  const migrationSql = erasureJournalMigrationSql({
    schema: ERASURE_JOURNAL_SCHEMA,
    prefix: PSEUDONYM_TABLE_PREFIX,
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
  const migrated = await attempt(() => migrateOn(owner, migrationSql.value));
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
