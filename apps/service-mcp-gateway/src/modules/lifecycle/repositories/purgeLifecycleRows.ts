import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { lifecycleDelivery } from "../tables/lifecycleDelivery.ts";
import { lifecycleLicense } from "../tables/lifecycleLicense.ts";

/** One batch of the tenant purge: up to `limit` handled deliveries, then the license record of the transaction's tenant (ADR 0032 §5). */
export function purgeLifecycleRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [lifecycleDelivery, lifecycleLicense], limit });
}
