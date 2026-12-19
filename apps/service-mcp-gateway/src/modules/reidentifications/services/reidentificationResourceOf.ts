import type { IReidentificationResource } from "../interfaces/IReidentificationResource.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { reidentificationCloseReasonSchema } from "../schemas/reidentificationCloseReasonSchema.ts";
import { reidentificationStatusSchema } from "../schemas/reidentificationStatusSchema.ts";

/**
 * A time as ISO 8601, `null` when there is none.
 *
 * @param time - The time, if any.
 * @returns The ISO 8601 text, or `null`.
 */
function isoOrNull(time: Date | null | undefined): string | null {
  return time?.toISOString() ?? null;
}

/**
 * The decision attribute: the approver, the outcome and the comment of the first decision.
 *
 * @param decision - The first decision of the approval request, if any.
 * @returns The decision, or `null` while undecided.
 */
function decisionOf(
  decision: IReidentificationView["approval"]["decisions"][number] | undefined,
): IReidentificationResource["attributes"]["decision"] {
  if (decision === undefined) return null;
  return {
    approver: { type: "user", id: decision.approver.id },
    outcome: decision.outcome,
    comment: decision.reason ?? null,
    decidedAt: decision.decidedAt,
  };
}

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
      decision: decisionOf(decision),
      createdAt: row.createdAt.toISOString(),
      approvedAt: isoOrNull(row.approvedAt),
      revealedAt: isoOrNull(row.revealedAt),
      closedAt: isoOrNull(row.closedAt),
      expiresAt: isoOrNull(dueAt),
    },
    relationships: {
      auditRecords: {
        data: row.auditRecordIds.map((id) => ({ type: "audit-records" as const, id })),
      },
    },
  };
}
