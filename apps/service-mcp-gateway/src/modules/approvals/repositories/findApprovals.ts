import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/** The approval requests of the transaction's tenant with the given ids, in no order. */
export async function findApprovals(
  transaction: TenantTransaction,
  approvalIds: readonly string[],
): Promise<ApprovalRow[]> {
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
