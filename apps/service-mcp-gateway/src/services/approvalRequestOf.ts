import type { ApprovalRequest } from "@fundusstack/approvals";
import type { Actor, IdentifiedActor } from "@fundusstack/core";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";

/** The identified principal of a stored type and id. */
function identifiedActorOf(type: string, id: string): IdentifiedActor {
  return { type: type as IdentifiedActor["type"], id };
}

/** The actor of a stored type and id; a `system` actor has no id. */
function actorOf(type: string, id: string): Actor {
  return type === "system" ? { type: "system" } : identifiedActorOf(type, id);
}

/** Turns a stored row into the `ApprovalRequest` the functions of `@fundusstack/approvals` decide on. */
export function approvalRequestOf(row: IApprovalRow): ApprovalRequest {
  return {
    id: row.id,
    tenantId: row.tenantId,
    subject: { type: row.subjectType, id: row.subjectId },
    requester: identifiedActorOf(row.requesterType, row.requesterId),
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
