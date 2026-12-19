import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { lifecycleDelivery } from "../tables/lifecycleDelivery.ts";
import { lifecycleTenantState } from "../tables/lifecycleTenantState.ts";

/**
 * One batch of the tenant purge: up to `limit` handled deliveries and the recorded state of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of deleted rows; fewer than `limit` once none is left.
 */
export function purgeLifecycleRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [lifecycleTenantState, lifecycleDelivery], limit });
}
