import type { IApprovalRequest } from "@fundusstack/server-sdk/approvals";
import type { IApprovalChanges } from "../interfaces/IApprovalChanges.ts";

/**
 * What a change of `@fundusstack/server-sdk/approvals` writes to a stored request: its
 * status, decisions and how it was closed. Actors are stored by type and
 * id only, so a display name never reaches the table.
 *
 * @param request - The request as `@fundusstack/server-sdk/approvals` changed it.
 * @returns The columns to update; `null` for a request that is still open or was not withdrawn.
 */
export function approvalChangesOf(request: IApprovalRequest): IApprovalChanges {
  return {
    status: request.status,
    decisions: request.decisions.map((decision) => ({
      approver: { type: decision.approver.type, id: decision.approver.id },
      outcome: decision.outcome,
      ...(decision.reason === undefined ? {} : { reason: decision.reason }),
      decidedAt: decision.decidedAt,
      isByRequester: decision.isByRequester,
    })),
    closedAt: request.closedAt === undefined ? null : new Date(request.closedAt),
    closedByType: request.closedBy?.type ?? null,
    closedById: request.closedBy?.id ?? null,
    withdrawalReason: request.withdrawalReason ?? null,
  };
}
