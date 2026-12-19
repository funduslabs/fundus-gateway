import type { ApprovalRequest } from "@fundusstack/approvals";
import type { Actor, IdentifiedActor } from "@fundusstack/core";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalStatusOf } from "./approvalStatusOf.ts";

/**
 * The identified principal of a stored type and id. The gateway's own
 * requests store the requester `system`, which `IdentifiedActor` does not
 * name; `@fundusstack/approvals` only compares it by type and id.
 */
function identifiedActorOf(type: string, id: string): IdentifiedActor {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- a `system` requester has no `IdentifiedActor` type (FUN-262)
  return { type: type as IdentifiedActor["type"], id };
}

/** The actor of a stored type and id; a `system` actor has no id. */
function actorOf(type: string, id: string): Actor {
  return type === "system" ? { type: "system" } : identifiedActorOf(type, id);
}

/**
 * Turns a stored row into the `ApprovalRequest` the functions of `@fundusstack/approvals` decide on.
 *
 * @param row - The stored approval request.
 * @returns The request with ISO timestamps; expiry, closing and withdrawal reason only where the row has them.
 */
export function approvalRequestOf(row: IApprovalRow): ApprovalRequest {
  return {
    id: row.id,
    tenantId: row.tenantId,
    subject: { type: row.subjectType, id: row.subjectId },
    requester: identifiedActorOf(row.requesterType, row.requesterId),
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
