import type { ApprovalResource } from "../interfaces/ApprovalResource.ts";
import type { ApprovalRow } from "../../../interfaces/ApprovalRow.ts";

type Attributes = ApprovalResource["attributes"];

/** Turns an approval row into its `approvals` resource; the subject is a relationship. */
export function approvalResourceOf(row: ApprovalRow): ApprovalResource {
  return {
    type: "approvals",
    id: row.id,
    attributes: {
      subjectType: row.subjectType as Attributes["subjectType"],
      status: row.status as Attributes["status"],
      requester: { type: row.requesterType, id: row.requesterId } as Attributes["requester"],
      reason: row.reason,
      policy: row.policy as Attributes["policy"],
      snapshot: row.snapshot as Attributes["snapshot"],
      warnings: row.warnings as Attributes["warnings"],
      decisions: row.decisions.map((decision) => ({
        approver: decision.approver as Attributes["requester"],
        outcome: decision.outcome,
        reason: decision.reason ?? null,
        decidedAt: decision.decidedAt,
        byRequester: decision.byRequester,
      })),
      createdAt: row.createdAt.toISOString(),
      closedAt: row.closedAt?.toISOString() ?? null,
      closedBy:
        row.closedByType === null || row.closedById === null
          ? null
          : ({ type: row.closedByType, id: row.closedById } as Attributes["requester"]),
      withdrawalReason: row.withdrawalReason,
    },
    relationships: {
      subject: { data: { type: row.subjectType as Attributes["subjectType"], id: row.subjectId } },
    },
  };
}
