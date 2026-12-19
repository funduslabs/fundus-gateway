import type { IReidentificationResource } from "../interfaces/IReidentificationResource.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { reidentificationCloseReasonSchema } from "../schemas/reidentificationCloseReasonSchema.ts";
import { reidentificationStatusSchema } from "../schemas/reidentificationStatusSchema.ts";

/**
 * Turns a re-identification and its approval request into its
 * `reidentifications` resource: the reason and the decision with its
 * comment come from the approval request; the cited records are a
 * relationship. Never the identity.
 *
 * @param view - The re-identification with its due time and its approval request.
 * @returns The resource, whose `expiresAt` is the current due time, null once the re-identification is final.
 */
export function reidentificationResourceOf(view: IReidentificationView): IReidentificationResource {
  const { reidentification: row, approval, dueAt } = view;
  const [decision] = approval.decisions;
  return {
    type: "reidentifications",
    id: row.id,
    attributes: {
      status: reidentificationStatusSchema.parse(row.status),
      closeReason: row.closeReason === null ? null : reidentificationCloseReasonSchema.parse(row.closeReason),
      pseudonym: row.pseudonym,
      reason: approval.reason,
      requester: { type: "user", id: row.requesterId },
      decision:
        decision === undefined
          ? null
          : {
              approver: { type: "user", id: decision.approver.id },
              outcome: decision.outcome,
              comment: decision.reason ?? null,
              decidedAt: decision.decidedAt,
            },
      createdAt: row.createdAt.toISOString(),
      approvedAt: row.approvedAt?.toISOString() ?? null,
      revealedAt: row.revealedAt?.toISOString() ?? null,
      closedAt: row.closedAt?.toISOString() ?? null,
      expiresAt: dueAt?.toISOString() ?? null,
    },
    relationships: {
      auditRecords: {
        data: row.auditRecordIds.map((id) => ({ type: "audit-records" as const, id })),
      },
    },
  };
}
