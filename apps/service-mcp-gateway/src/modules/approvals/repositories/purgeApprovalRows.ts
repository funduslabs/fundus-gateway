import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { approvalsRequest } from "../../../tables/approvalsRequest.ts";

/** One batch of the tenant purge: up to `limit` approval requests of the transaction's tenant. */
export function purgeApprovalRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [approvalsRequest], limit });
}
