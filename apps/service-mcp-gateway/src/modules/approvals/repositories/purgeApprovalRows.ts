import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/** One batch of the tenant purge: up to `limit` approval requests of the transaction's tenant (ADR 0032 §5). */
export function purgeApprovalRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [approvalsRequest], limit });
}
