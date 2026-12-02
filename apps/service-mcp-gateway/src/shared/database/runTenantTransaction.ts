import { sql } from "drizzle-orm";
import type { BackgroundTenantTransactionInput } from "./interfaces/BackgroundTenantTransactionInput.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import { tenantIdSetting } from "./tenantIdSetting.ts";

/**
 * Opens a transaction with `app.tenant_id` set to the tenant for this
 * transaction only (`set_config(…, true)`, the function form of `SET
 * LOCAL`) and runs the work in it. Only the two tenant transaction
 * functions call it.
 */
export function runTenantTransaction<TResult>(
  context: DatabaseContext,
  input: BackgroundTenantTransactionInput<TResult>,
): Promise<TResult> {
  if (input.tenantId === "") throw new Error("A tenant transaction needs a tenant.");
  return context.database.transaction(async (database) => {
    await database.execute(sql`select set_config(${tenantIdSetting}, ${input.tenantId}, true)`);
    return input.work({ tenantId: input.tenantId, database });
  });
}
