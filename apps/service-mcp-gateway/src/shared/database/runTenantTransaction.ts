import { FundusError } from "@funduslabs/core";
import { sql } from "drizzle-orm";
import type { BackgroundTenantTransactionInput } from "./interfaces/BackgroundTenantTransactionInput.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import { tenantIdSetting } from "./tenantIdSetting.ts";
import { withoutQueryParameters } from "./withoutQueryParameters.ts";

/**
 * Opens a transaction with `app.tenant_id` set to the tenant for this
 * transaction only (`set_config(…, true)`, the function form of `SET
 * LOCAL`) and runs the work in it. Fails with `503`
 * `database_unavailable` until the start migrated the database and checked
 * the application role. A failed query leaves without its bound parameters
 * (`withoutQueryParameters`). Only the two tenant transaction functions call it.
 */
export function runTenantTransaction<TResult>(
  context: DatabaseContext,
  input: BackgroundTenantTransactionInput<TResult>,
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
        await database.execute(sql`select set_config(${tenantIdSetting}, ${input.tenantId}, true)`);
        return input.work({ tenantId: input.tenantId, database });
      },
      input.snapshot === true ? { isolationLevel: "repeatable read", accessMode: "read only" } : undefined,
    )
    .catch((error: unknown) => {
      throw withoutQueryParameters(error);
    });
}
