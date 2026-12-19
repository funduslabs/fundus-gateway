import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { lifecycleDelivery } from "../tables/lifecycleDelivery.ts";
import { lifecycleTenantState } from "../tables/lifecycleTenantState.ts";

/** One batch of the tenant purge: up to `limit` handled deliveries and the recorded state of the transaction's tenant. */
export function purgeLifecycleRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [lifecycleTenantState, lifecycleDelivery], limit });
}
