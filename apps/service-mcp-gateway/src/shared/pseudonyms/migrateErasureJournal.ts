import { erasureJournalMigrationSql } from "@fundusstack/pseudonymization";
import postgres from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { invalidConnectionUrl } from "../../config/invalidConnectionUrl.ts";
import { migrationLockKey } from "../database/migrationLockKey.ts";
import { readRoleName } from "../database/readRoleName.ts";
import { erasureJournalSchema } from "./erasureJournalSchema.ts";
import type { JournalIdentity } from "./interfaces/JournalIdentity.ts";
import { pseudonymTablePrefix } from "./pseudonymTablePrefix.ts";
import { valueOf } from "../results/valueOf.ts";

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
}): Promise<JournalIdentity> {
  const { erasureJournal } = input.config.audit;
  const owner = ownerConnectionOf(erasureJournal.ownerUrl);
  const stop = (): void => {
    void owner.end({ timeout: 0 });
  };
  input.signal.addEventListener("abort", stop, { once: true });
  try {
    await owner`select pg_advisory_lock(${migrationLockKey})`;
    const table = `${erasureJournalSchema}.${pseudonymTablePrefix}_erasure`;
    await owner.begin(async (transaction) => {
      await transaction`create schema if not exists ${owner(erasureJournalSchema)}`;
      const [found] = await transaction<
        { exists: boolean }[]
      >`select to_regclass(${table}) is not null as "exists"`;
      if (found?.exists === true) return;
      await transaction.unsafe(
        valueOf(
          erasureJournalMigrationSql({
            schema: erasureJournalSchema,
            prefix: pseudonymTablePrefix,
            applicationRole: readRoleName(erasureJournal.url),
          }),
        ),
      );
    });
    const [identity] = await owner<JournalIdentity[]>`
      select current_database() as "database", to_regclass(${table})::oid::int8::text as "table"`;
    await owner`select pg_advisory_unlock(${migrationLockKey})`;
    if (identity === undefined) throw new Error("The erasure journal could not be read.");
    return identity;
  } finally {
    input.signal.removeEventListener("abort", stop);
    await owner.end({ timeout: 5 });
  }
}

/** The connection of the journal's migration role; a URL the driver cannot parse fails without repeating it. */
function ownerConnectionOf(url: string): postgres.Sql {
  try {
    return postgres(url, {
      max: 1,
      onnotice: () => {},
      connection: { application_name: "service-mcp-gateway-journal-migrations" },
    });
  } catch {
    throw invalidConnectionUrl("products.mcp-gateway.audit.erasureJournal.ownerUrl");
  }
}
