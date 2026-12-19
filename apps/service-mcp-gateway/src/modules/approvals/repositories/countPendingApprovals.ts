import { and, count, eq, inArray, min } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { approvalSubjectTypes } from "../../../constants/approvalSubjectTypes.ts";
import type { PendingApprovalCounts } from "../../../interfaces/PendingApprovalCounts.ts";
import { approvalsRequest } from "../../../tables/approvalsRequest.ts";

/**
 * Counts the open approval requests of servers and tools of the
 * transaction's tenant, with the oldest of each, on the partial unique
 * index of open requests. Requests of re-identifications are never counted
 * here.
 */
export async function countPendingApprovals(transaction: TenantTransaction): Promise<PendingApprovalCounts> {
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
        inArray(approvalsRequest.subjectType, [...approvalSubjectTypes]),
      ),
    )
    .groupBy(approvalsRequest.subjectType);
  const of = (subjectType: string) => {
    const row = rows.find((candidate) => candidate.subjectType === subjectType);
    return { count: row?.count ?? 0, oldestCreatedAt: row?.oldestCreatedAt ?? null };
  };
  return { servers: of("servers"), tools: of("tools") };
}
