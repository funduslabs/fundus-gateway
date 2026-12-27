import { APPROVAL_SUBJECT_TYPES } from "../constants/APPROVAL_SUBJECT_TYPES.ts";
import { APPROVAL_WARNINGS } from "../constants/APPROVAL_WARNINGS.ts";
import type { IApprovalActor } from "../interfaces/IApprovalActor.ts";
import type { IApprovalResource } from "../interfaces/IApprovalResource.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import type { IApprovalSnapshot } from "../interfaces/IApprovalSnapshot.ts";
import { approvalStatusOf } from "./approvalStatusOf.ts";
import { checkedApprovalOf } from "./checkedApprovalOf.ts";

/** The actor types an `approvals` resource names. */
const APPROVAL_ACTOR_TYPES = ["user", "service_account", "system"] as const;

/**
 * Whether a stored subject type is one `/v1/approvals` shows.
 * @param value - The stored `subject_type`.
 * @returns `true` for `servers` and `tools`, `false` for a re-identification's `pseudonym`.
 */
function isApprovalSubjectType(value: string): value is IApprovalResource["attributes"]["subjectType"] {
  return APPROVAL_SUBJECT_TYPES.some((type) => type === value);
}

/**
 * Whether a stored warning is one the API names.
 * @param value - One stored warning.
 * @returns `true` for a warning of `APPROVAL_WARNINGS`.
 */
function isApprovalWarning(value: string): value is IApprovalResource["attributes"]["warnings"][number] {
  return APPROVAL_WARNINGS.some((warning) => warning === value);
}

/**
 * The actor of a stored type and id. The table's check admits only the types of the API.
 * @param type - The stored type: `user`, `service_account` or `system`.
 * @param id - The stored id.
 * @returns The actor; throws for a type the table's check refuses.
 */
function approvalActorOf(type: string, id: string): IApprovalActor {
  const known = APPROVAL_ACTOR_TYPES.find((actorType) => actorType === type);
  if (known === undefined) throw new Error(`An approval names the unknown actor type ${type}.`);
  return { type: known, id };
}

/**
 * The actor of a stored type and id that a request may lack.
 * @param type - The stored type, or `null`.
 * @param id - The stored id, or `null`.
 * @returns The actor, or `null` without one.
 */
function optionalActorOf(type: string | null, id: string | null): IApprovalActor | null {
  return type === null || id === null ? null : approvalActorOf(type, id);
}

/**
 * The snapshot of a server's or a tool's request as the API answers it.
 * @param snapshot - The stored snapshot.
 * @returns The snapshot; throws for a re-identification's, which `/v1/approvals` never reads.
 */
function snapshotOf(snapshot: IApprovalSnapshot): IApprovalResource["attributes"]["snapshot"] {
  if ("auditRecordIds" in snapshot)
    throw new Error("A re-identification's request has no approvals resource.");
  if ("tools" in snapshot) return { ...snapshot, tools: [...snapshot.tools] };
  return { ...snapshot, changedFields: [...snapshot.changedFields] };
}

/**
 * Turns an approval row into its `approvals` resource; the subject is a relationship.
 *
 * @param stored - The stored approval request of a server or a tool.
 * @returns The resource; throws for a re-identification's request, which has none.
 */
export function approvalResourceOf(stored: IApprovalRow): IApprovalResource {
  const row = checkedApprovalOf(stored);
  const { subjectType } = row;
  if (!isApprovalSubjectType(subjectType)) {
    throw new Error("A re-identification's request has no approvals resource.");
  }
  return {
    type: "approvals",
    id: row.id,
    attributes: {
      subjectType,
      status: approvalStatusOf(row.status),
      requester: approvalActorOf(row.requesterType, row.requesterId),
      author: optionalActorOf(row.authorType, row.authorId),
      reason: row.reason,
      policy: row.policy,
      snapshot: snapshotOf(row.snapshot),
      warnings: row.warnings.filter(isApprovalWarning),
      findings: row.findings,
      decisions: row.decisions.map((decision) => ({
        approver: approvalActorOf(decision.approver.type, decision.approver.id),
        outcome: decision.outcome,
        reason: decision.reason ?? null,
        decidedAt: decision.decidedAt,
        isByRequester: decision.isByRequester,
      })),
      createdAt: row.createdAt.toISOString(),
      closedAt: row.closedAt?.toISOString() ?? null,
      closedBy: optionalActorOf(row.closedByType, row.closedById),
      withdrawalReason: row.withdrawalReason,
    },
    relationships: {
      subject: { data: { type: subjectType, id: row.subjectId } },
    },
  };
}
