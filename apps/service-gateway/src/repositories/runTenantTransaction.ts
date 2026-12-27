import { err, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import type { IBackgroundTenantTransactionArgs } from "../interfaces/IBackgroundTenantTransactionArgs.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { runTransaction } from "./runTransaction.ts";
import { tenantPurge } from "../tables/tenantPurge.ts";
import { TENANT_ID_SETTING } from "../constants/TENANT_ID_SETTING.ts";
import { tenantWritersLockKey } from "./tenantWritersLockKey.ts";

/**
 * Opens a transaction with `app.tenant_id` set to the tenant for this
 * transaction only (`set_config(…, true)`, the function form of `SET
 * LOCAL`) and runs the work in it (`runTransaction`: it rolls back on
 * `err(…)`). Fails with `503` `database_unavailable` until the start
 * migrated the database and checked the application role. A failed query
 * is the cause of a `500` `internal`, without its bound parameters. With
 * `shouldRefusePurging` (requests and platform events other than the purge), it
 * takes the tenant writers' lock shared and reads in the same round trip
 * whether the tenant's data is being purged, and then fails with `503`
 * `tenant_purging`.
 *
 * @param context - The database and the start state that tells whether it is ready.
 * @param input - The tenant's ID, the work, whether to read on one snapshot and whether to refuse a purging tenant.
 * @returns The work's result, or the error of the transaction, of the work or of a refusal.
 */
export async function runTenantTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  input: IBackgroundTenantTransactionArgs<TValue, TError> & { readonly shouldRefusePurging?: boolean },
): Promise<IResult<TValue, TError | IRequestError>> {
  if (input.tenantId === "") {
    return err({
      code: "internal",
      detail: "The request could not be completed.",
      cause: new Error("A tenant transaction needs a tenant."),
    });
  }
  if (!context.start.isDatabaseReady) {
    return err({ code: "database_unavailable", detail: "The database is not ready yet." });
  }
  return runTransaction(
    context.database,
    async (database): Promise<IResult<TValue, TError | IRequestError>> => {
      if (input.shouldRefusePurging !== true) {
        await database.execute(sql`select set_config(${TENANT_ID_SETTING}, ${input.tenantId}, true)`);
        return input.work({ tenantId: input.tenantId, database });
      }
      // Sent together, in this order, in one round trip: the tenant, the writers' shared lock a
      // purge's start waits for, then the check under both.
      const [, , purging] = await Promise.all([
        database.execute(sql`select set_config(${TENANT_ID_SETTING}, ${input.tenantId}, true)`),
        database.execute(sql`select pg_advisory_xact_lock_shared(${tenantWritersLockKey(input.tenantId)})`),
        database.execute<{ isPurging: boolean }>(
          sql`select exists (select 1 from ${tenantPurge} where ${tenantPurge.tenantId} = ${input.tenantId}) as "isPurging"`,
        ),
      ]);
      const [row] = purging;
      if (row?.isPurging === true) {
        return err({ code: "tenant_purging", detail: "The data of this organization is being deleted." });
      }
      return input.work({ tenantId: input.tenantId, database });
    },
    input.isSnapshot === true ? { isolationLevel: "repeatable read", accessMode: "read only" } : undefined,
  );
}
