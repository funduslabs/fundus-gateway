import { and, count, eq, inArray, min } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { APPROVAL_SUBJECT_TYPES } from "../../../constants/APPROVAL_SUBJECT_TYPES.ts";
import type { IPendingApprovalCounts } from "../../../interfaces/IPendingApprovalCounts.ts";
import { approvalsRequest } from "../../../tables/approvalsRequest.ts";

/**
 * Counts the open approval requests of servers and tools of the
 * transaction's tenant, with the oldest of each, on the partial unique
 * index of open requests. Requests of re-identifications are never counted
 * here.
 *
 * @param transaction - The tenant transaction to count in.
 * @returns Per subject type, the number of open requests and the creation time of the oldest (null without any).
 */
export async function countPendingApprovals(
  transaction: ITenantTransaction,
): Promise<IPendingApprovalCounts> {
  const rows = await transaction.database
    .select({
      subjectType: approvalsRequest.subjectType,
      count: count(),
      oldestCreatedAt: min(approvalsRequest.createdAt),
    })
    .from(approvalsRequest)
    .where(
      and(
        eq(approvalsRequest.tenantId, transaction.tenantId),
        eq(approvalsRequest.status, "pending"),
        inArray(approvalsRequest.subjectType, [...APPROVAL_SUBJECT_TYPES]),
      ),
    )
    .groupBy(approvalsRequest.subjectType);
  const of = (subjectType: string) => {
    const row = rows.find((candidate) => candidate.subjectType === subjectType);
    return { count: row?.count ?? 0, oldestCreatedAt: row?.oldestCreatedAt ?? null };
  };
  return { servers: of("servers"), tools: of("tools") };
}
