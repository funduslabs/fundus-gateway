import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import type { IApproval } from "../interfaces/IApproval.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

/** Statuses of an approval request the client knows. */
const STATUSES: readonly unknown[] = ["pending", "approved", "rejected", "withdrawn", "expired"];

/** Subject types the client knows. */
const SUBJECT_TYPES: readonly unknown[] = ["servers", "tools"];

/** Whether a value is a timestamp. */
function isTime(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether a value is one decision of an approval request. */
function isDecision(value: unknown): boolean {
  return (
    isRecord(value) &&
    isActor(value.approver) &&
    (value.outcome === "approved" || value.outcome === "rejected") &&
    (value.reason === null || typeof value.reason === "string") &&
    isTime(value.decidedAt) &&
    typeof value.isByRequester === "boolean"
  );
}

/** Whether a value names a tool an approval covers. */
function isTool(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.exposedName === "string"
  );
}

/** Whether a value is a tool definition with its hash. */
function isDefinition(value: unknown): boolean {
  return isRecord(value) && isRecord(value.definition) && typeof value.definitionHash === "string";
}

/**
 * Whether a value is the snapshot of what a request approves: a server's
 * with its tools and their definitions, or a tool's with the definitions
 * of its diff.
 */
function isSnapshot(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return "url" in value ? isServerSnapshot(value) : isToolSnapshot(value);
}

/** Whether a value is a tool of a server's snapshot with its definition. */
function isSnapshotTool(tool: unknown): boolean {
  return (
    isTool(tool) &&
    isRecord(tool) &&
    (tool.definition === null || isRecord(tool.definition)) &&
    typeof tool.definitionHash === "string"
  );
}

/** Whether a snapshot is a server's, with its tools and their definitions. */
function isServerSnapshot(value: Readonly<Record<string, unknown>>): boolean {
  return (
    typeof value.url === "string" &&
    typeof value.credentialMode === "string" &&
    Array.isArray(value.tools) &&
    value.tools.every(isSnapshotTool)
  );
}

/** Whether a snapshot is a tool's, with the definitions of its diff. */
function isToolSnapshot(value: Readonly<Record<string, unknown>>): boolean {
  return (
    typeof value.serverId === "string" &&
    isTool(value.tool) &&
    (value.change === "added" || value.change === "changed") &&
    (value.previous === null || isDefinition(value.previous)) &&
    isDefinition(value.current) &&
    Array.isArray(value.changedFields) &&
    value.changedFields.every((field) => typeof field === "string")
  );
}

/** Whether a value is a principal as approvals name them. */
function isActor(value: unknown): boolean {
  return (
    isRecord(value) &&
    (value.type === "user" || value.type === "service_account" || value.type === "system") &&
    typeof value.id === "string"
  );
}

/** Whether the attributes of an approval request hold everything a caller decides on. */
function isApproval(
  approval: IResourceAttributes,
): approval is IResourceAttributes & Omit<IApproval, "subject"> {
  return hasRequest(approval) && hasOutcome(approval);
}

/** Whether the attributes of an approval request hold its status, subject type, requester, reason and decisions. */
function hasRequest(approval: IResourceAttributes): boolean {
  const decisions = approval.decisions;
  return (
    STATUSES.includes(approval.status) &&
    SUBJECT_TYPES.includes(approval.subjectType) &&
    isActor(approval.requester) &&
    typeof approval.reason === "string" &&
    Array.isArray(decisions) &&
    decisions.every(isDecision)
  );
}

/** Whether the attributes of an approval request hold its snapshot, policy, warnings and times. */
function hasOutcome(approval: IResourceAttributes): boolean {
  return (
    isSnapshot(approval.snapshot) &&
    isRecord(approval.policy) &&
    Array.isArray(approval.warnings) &&
    approval.warnings.every((warning) => typeof warning === "string") &&
    isTime(approval.createdAt) &&
    (approval.closedAt === null || isTime(approval.closedAt))
  );
}

/**
 * The approval of an `approvals` resource object, with its subject. Every
 * attribute a caller decides on is checked (status, subject, requester,
 * decisions, times); anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The approval request, or `internal` (`502`) for a malformed answer.
 */
export function toApproval(value: unknown, operation: string): IResult<IApproval, ApiError> {
  const resource = jsonApi.toResource<IResourceAttributes>(value, { operation, type: "approvals" });
  if (!resource.isOk) return resource;
  const approval = resource.value;
  // `toResource` keeps attributes and id only; the subject is a relationship of the resource object.
  const relationship = relationshipsOf(value)["subject"];
  const subject = isRecord(relationship) ? relationship["data"] : undefined;
  if (
    !isApproval(approval) ||
    !isRecord(subject) ||
    subject["type"] !== approval.subjectType ||
    typeof subject["id"] !== "string"
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ ...approval, subject: { type: approval.subjectType, id: subject["id"] } });
}
