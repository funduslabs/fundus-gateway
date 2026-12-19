import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { lifecycleDelivery } from "../tables/lifecycleDelivery.ts";
import { lifecycleTenantState } from "../tables/lifecycleTenantState.ts";

/** One batch of the tenant purge: up to `limit` handled deliveries and the recorded state of the transaction's tenant. */
export function purgeLifecycleRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [lifecycleTenantState, lifecycleDelivery], limit });
}
