import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/**
 * One batch of the tenant purge: up to `limit` deadlines, then re-identifications of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of rows deleted, `0` when the tenant has no re-identification rows left.
 */
export function purgeReidentificationRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, {
    tables: [reidentificationsDeadline, reidentificationsRequest],
    limit,
  });
}
