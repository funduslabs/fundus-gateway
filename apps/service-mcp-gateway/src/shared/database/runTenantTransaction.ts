import { FundusError } from "@funduslabs/core";
import { sql } from "drizzle-orm";
import type { BackgroundTenantTransactionInput } from "./interfaces/BackgroundTenantTransactionInput.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import { tenantPurge } from "./tables/tenantPurge.ts";
import { tenantIdSetting } from "./tenantIdSetting.ts";
import { tenantWritersLockKey } from "./tenantWritersLockKey.ts";
import { withoutQueryParameters } from "./withoutQueryParameters.ts";

/**
 * Opens a transaction with `app.tenant_id` set to the tenant for this
 * transaction only (`set_config(…, true)`, the function form of `SET
 * LOCAL`) and runs the work in it. Fails with `503`
 * `database_unavailable` until the start migrated the database and checked
 * the application role. A failed query leaves without its bound parameters
 * (`withoutQueryParameters`). With `refusePurging` (requests and platform
 * events other than the purge), it takes the tenant writers' lock shared and
 * reads in the same round trip whether the tenant's data is being purged,
 * and then fails with `503` `tenant_purging` (ADR 0032 §5).
 */
export function runTenantTransaction<TResult>(
  context: DatabaseContext,
  input: BackgroundTenantTransactionInput<TResult> & { readonly refusePurging?: boolean },
): Promise<TResult> {
  if (input.tenantId === "") throw new Error("A tenant transaction needs a tenant.");
  if (!context.start.databaseReady) {
    return Promise.reject(
      new FundusError("database_unavailable", "The database is not ready yet.", { status: 503 }),
    );
  }
  return context.database
    .transaction(
      async (database) => {
        if (input.refusePurging !== true) {
          await database.execute(sql`select set_config(${tenantIdSetting}, ${input.tenantId}, true)`);
          return input.work({ tenantId: input.tenantId, database });
        }
        // Sent together, in this order, in one round trip: the tenant, the writers' shared lock a
        // purge's start waits for, then the check under both.
        const [, , purging] = await Promise.all([
          database.execute(sql`select set_config(${tenantIdSetting}, ${input.tenantId}, true)`),
          database.execute(sql`select pg_advisory_xact_lock_shared(${tenantWritersLockKey(input.tenantId)})`),
          database.execute<{ purging: boolean }>(
            sql`select exists (select 1 from ${tenantPurge} where ${tenantPurge.tenantId} = ${input.tenantId}) as purging`,
          ),
        ]);
        const [row] = purging;
        if (row?.purging === true) throw tenantPurging();
        return input.work({ tenantId: input.tenantId, database });
      },
      input.snapshot === true ? { isolationLevel: "repeatable read", accessMode: "read only" } : undefined,
    )
    .catch((error: unknown) => {
      throw withoutQueryParameters(error);
    });
}

/** `503` `tenant_purging`: the tenant's license expired and its data is being deleted. */
function tenantPurging(): FundusError {
  return new FundusError(
    "tenant_purging",
    "The data of this organization is being deleted after its license expired.",
    { status: 503 },
  );
}
