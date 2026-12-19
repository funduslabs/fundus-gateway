import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { approvalsRequest } from "../../../tables/approvalsRequest.ts";

/**
 * One batch of the tenant purge: up to `limit` approval requests of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of deleted rows; `0` when the tenant has no approval requests left.
 */
export function purgeApprovalRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [approvalsRequest], limit });
}
