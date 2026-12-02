import { jsonApi } from "../http/jsonApi.ts";
import type { Approval } from "../interfaces/Approval.ts";

/** Statuses of an approval request the client knows. */
const STATUSES: readonly unknown[] = ["pending", "approved", "rejected", "withdrawn", "expired"];

/** Subject types the client knows. */
const SUBJECT_TYPES: readonly unknown[] = ["servers"];

/** Whether a value is a timestamp. */
function isTime(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether a value is a JSON object (not an array). */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether a value is one decision of an approval request. */
function isDecision(value: unknown): boolean {
  return (
    isObject(value) &&
    isActor(value.approver) &&
    (value.outcome === "approved" || value.outcome === "rejected") &&
    (value.reason === null || typeof value.reason === "string") &&
    isTime(value.decidedAt) &&
    typeof value.byRequester === "boolean"
  );
}

/** Whether a value is the snapshot of what a request approves, with its tools. */
function isSnapshot(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value.url === "string" &&
    typeof value.credentialMode === "string" &&
    Array.isArray(value.tools) &&
    value.tools.every(
      (tool) =>
        isObject(tool) &&
        typeof tool.id === "string" &&
        typeof tool.name === "string" &&
        typeof tool.exposedName === "string",
    )
  );
}

/** Whether a value is a principal as approvals name them. */
function isActor(value: unknown): boolean {
  const actor = value as Record<string, unknown> | null | undefined;
  return (
    typeof actor === "object" &&
    actor !== null &&
    (actor.type === "user" || actor.type === "service_account") &&
    typeof actor.id === "string"
  );
}

/**
 * The approval of an `approvals` resource object, with its subject. Every
 * attribute a caller decides on is checked (status, subject, requester,
 * decisions, times); anything else is a malformed answer of `operation`.
 */
export function toApproval(value: unknown, operation: string): Approval {
  const approval = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "approvals" });
  // `toResource` keeps attributes and id only; the subject is a relationship of the resource object.
  const { relationships } = value as {
    relationships?: { subject?: { data?: { type?: unknown; id?: unknown } } };
  };
  const subject = relationships?.subject?.data;
  const decisions = approval.decisions;
  if (
    !STATUSES.includes(approval.status) ||
    !SUBJECT_TYPES.includes(approval.subjectType) ||
    subject?.type !== approval.subjectType ||
    typeof subject?.id !== "string" ||
    !isActor(approval.requester) ||
    typeof approval.reason !== "string" ||
    !Array.isArray(decisions) ||
    !decisions.every(isDecision) ||
    !isSnapshot(approval.snapshot) ||
    !isObject(approval.policy) ||
    !Array.isArray(approval.warnings) ||
    !approval.warnings.every((warning) => typeof warning === "string") ||
    !isTime(approval.createdAt) ||
    (approval.closedAt !== null && !isTime(approval.closedAt))
  ) {
    throw jsonApi.malformedAnswer(operation);
  }
  return { ...approval, subject: { type: subject.type, id: subject.id } } as unknown as Approval;
}
