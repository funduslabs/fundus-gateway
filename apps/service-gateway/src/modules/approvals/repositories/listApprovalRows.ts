import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import type { IApprovalListFilters } from "../interfaces/IApprovalListFilters.ts";
import type { IApprovalRow } from "../../../interfaces/IApprovalRow.ts";
import { approvalsRequest } from "../../../tables/approvalsRequest.ts";
import { approvalSortColumns } from "./approvalSortColumns.ts";

/**
 * Reads the approval requests of the transaction's tenant that match the
 * filters, in the sort order, starting after the cursor (keyset pagination).
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The page request and the statuses, subject types and subject IDs to filter by; an empty list does
 *   not filter.
 * @returns At most `limit` approval rows.
 */
export async function listApprovalRows(
  transaction: ITenantTransaction,
  input: IApprovalListFilters,
): Promise<IApprovalRow[]> {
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
