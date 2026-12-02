import type { ApprovalRequest } from "@funduslabs/approvals";
import type { Actor } from "@funduslabs/core";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";

/** The principal of a stored type and id. */
function actorOf(type: string, id: string): Actor {
  return { type: type as Actor["type"], id };
}

/** Turns a stored row into the `ApprovalRequest` the functions of `@funduslabs/approvals` decide on. */
export function approvalRequestOf(row: ApprovalRow): ApprovalRequest {
  return {
    id: row.id,
    tenantId: row.tenantId,
    subject: { type: row.subjectType, id: row.subjectId },
    requester: actorOf(row.requesterType, row.requesterId),
    reason: row.reason,
    policy: row.policy,
    status: row.status as ApprovalRequest["status"],
    decisions: row.decisions,
    createdAt: row.createdAt.toISOString(),
    ...(row.expiresAt === null ? {} : { expiresAt: row.expiresAt.toISOString() }),
    ...(row.closedAt === null ? {} : { closedAt: row.closedAt.toISOString() }),
    ...(row.closedByType === null || row.closedById === null
      ? {}
      : { closedBy: actorOf(row.closedByType, row.closedById) }),
    ...(row.withdrawalReason === null ? {} : { withdrawalReason: row.withdrawalReason }),
  };
}
