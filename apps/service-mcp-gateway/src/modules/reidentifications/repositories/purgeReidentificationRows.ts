import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/** One batch of the tenant purge: up to `limit` deadlines, then re-identifications of the transaction's tenant. */
export function purgeReidentificationRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, {
    tables: [reidentificationsDeadline, reidentificationsRequest],
    limit,
  });
}
