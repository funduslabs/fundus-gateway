import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { sortConditionsOf } from "../../../shared/database/sortConditionsOf.ts";
import type { ApprovalListFilters } from "../interfaces/ApprovalListFilters.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";
import { approvalSortColumns } from "./approvalSortColumns.ts";

/**
 * Reads the approval requests of the transaction's tenant that match the
 * filters, in the sort order, starting after the cursor (keyset pagination).
 */
export async function listApprovalRows(
  transaction: TenantTransaction,
  input: ApprovalListFilters,
): Promise<ApprovalRow[]> {
  const { after, orderBy } = sortConditionsOf(input, approvalSortColumns, ["createdAt"]);
  return transaction.database
    .select()
    .from(approvalsRequest)
    .where(
      and(
        eq(approvalsRequest.tenantId, transaction.tenantId),
        input.statuses.length > 0 ? inArray(approvalsRequest.status, [...input.statuses]) : undefined,
        input.subjectTypes.length > 0
          ? inArray(approvalsRequest.subjectType, [...input.subjectTypes])
          : undefined,
        input.subjectIds.length > 0 ? inArray(approvalsRequest.subjectId, [...input.subjectIds]) : undefined,
        after,
      ),
    )
    .orderBy(...orderBy)
    .limit(input.limit);
}
