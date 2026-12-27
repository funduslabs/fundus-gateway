import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/**
 * The approval requests of the transaction's tenant with the given ids, in no order.
 *
 * @param transaction - The tenant transaction to read in.
 * @param approvalIds - The IDs of the approval requests to read.
 * @returns The rows found; IDs of no request of the tenant have none.
 */
export async function findApprovals(
  transaction: ITenantTransaction,
  approvalIds: readonly string[],
): Promise<IApprovalRow[]> {
  if (approvalIds.length === 0) return [];
  return transaction.database
    .select()
    .from(approvalsRequest)
    .where(
      and(
        eq(approvalsRequest.tenantId, transaction.tenantId),
        inArray(approvalsRequest.id, [...approvalIds]),
      ),
    );
}
