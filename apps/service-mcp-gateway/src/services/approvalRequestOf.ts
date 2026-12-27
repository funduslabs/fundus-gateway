import type { IApprovalRequest } from "@fundusstack/server-sdk/approvals";
import { actorSchema, type IActor } from "@fundusstack/platform-sdk/core";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalStatusOf } from "./approvalStatusOf.ts";

/**
 * The actor of a stored type and id. A `system` actor has no id; the
 * gateway's own requests store the requester `system`.
 */
function actorOf(type: string, id: string): IActor {
  return actorSchema.parse(type === "system" ? { type } : { type, id });
}

/**
 * Turns a stored row into the `IApprovalRequest` the functions of `@fundusstack/server-sdk/approvals` decide on.
 *
 * @param row - The stored approval request.
 * @returns The request with ISO timestamps; expiry, closing and withdrawal reason only where the row has them.
 */
export function approvalRequestOf(row: IApprovalRow): IApprovalRequest {
  return {
    id: row.id,
    tenantId: row.tenantId,
    subject: { type: row.subjectType, id: row.subjectId },
    // The rules know one person who may not decide: the author where the request names one, else who asked.
    requester:
      row.authorType === null || row.authorId === null
        ? actorOf(row.requesterType, row.requesterId)
        : actorOf(row.authorType, row.authorId),
    reason: row.reason,
    policy: row.policy,
    status: approvalStatusOf(row.status),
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
