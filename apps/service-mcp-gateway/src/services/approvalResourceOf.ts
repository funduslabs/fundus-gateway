import type { IApprovalResource } from "../interfaces/IApprovalResource.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";

type IAttributes = IApprovalResource["attributes"];

/** Turns an approval row into its `approvals` resource; the subject is a relationship. */
export function approvalResourceOf(row: IApprovalRow): IApprovalResource {
  return {
    type: "approvals",
    id: row.id,
    attributes: {
      subjectType: row.subjectType as IAttributes["subjectType"],
      status: row.status as IAttributes["status"],
      requester: { type: row.requesterType, id: row.requesterId } as IAttributes["requester"],
      reason: row.reason,
      policy: row.policy as IAttributes["policy"],
      snapshot: row.snapshot as IAttributes["snapshot"],
      warnings: row.warnings as IAttributes["warnings"],
      decisions: row.decisions.map((decision) => ({
        approver: decision.approver as IAttributes["requester"],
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
          : ({ type: row.closedByType, id: row.closedById } as IAttributes["requester"]),
      withdrawalReason: row.withdrawalReason,
    },
    relationships: {
      subject: { data: { type: row.subjectType as IAttributes["subjectType"], id: row.subjectId } },
    },
  };
}
