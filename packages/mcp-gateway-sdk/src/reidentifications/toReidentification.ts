import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { Reidentification } from "../interfaces/Reidentification.ts";

/** Statuses of a re-identification the client knows. */
const STATUSES: readonly unknown[] = ["requested", "approved", "rejected", "revealed", "closed"];

/** Whether a value is a timestamp. */
function isTime(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether a value is a timestamp or `null`. */
function isOptionalTime(value: unknown): boolean {
  return value === null || isTime(value);
}

/** Whether a value is a user as re-identifications name them. */
function isUser(value: unknown): boolean {
  const actor = value as Record<string, unknown> | null | undefined;
  return typeof actor === "object" && actor !== null && actor.type === "user" && typeof actor.id === "string";
}

/** Whether a value is the decision of a re-identification, or `null` while it waits. */
function isDecision(value: unknown): boolean {
  if (value === null) return true;
  const decision = value as Record<string, unknown> | undefined;
  return (
    typeof decision === "object" &&
    decision !== null &&
    isUser(decision.approver) &&
    (decision.outcome === "approved" || decision.outcome === "rejected") &&
    (decision.comment === null || typeof decision.comment === "string") &&
    isTime(decision.decidedAt)
  );
}

/**
 * The re-identification of a `reidentifications` resource object, with
 * the ids of the audit records it cites. Every attribute a caller decides
 * on is checked; anything else is a malformed answer of `operation`.
 */
export function toReidentification(value: unknown, operation: string): IResult<Reidentification, ApiError> {
  const reidentificationResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "reidentifications",
  });
  if (!reidentificationResource.isOk) return reidentificationResource;
  const reidentification = reidentificationResource.value;
  // `toResource` keeps attributes and id only; the cited records are a relationship of the resource object.
  const { relationships } = value as {
    relationships?: { auditRecords?: { data?: readonly { type?: unknown; id?: unknown }[] } };
  };
  const records = relationships?.auditRecords?.data;
  if (
    !STATUSES.includes(reidentification.status) ||
    typeof reidentification.pseudonym !== "string" ||
    typeof reidentification.reason !== "string" ||
    !isUser(reidentification.requester) ||
    !isDecision(reidentification.decision) ||
    !Array.isArray(records) ||
    !records.every(
      (record) =>
        typeof record === "object" &&
        record !== null &&
        record.type === "audit-records" &&
        typeof record.id === "string",
    ) ||
    !isTime(reidentification.createdAt) ||
    !isOptionalTime(reidentification.approvedAt) ||
    !isOptionalTime(reidentification.revealedAt) ||
    !isOptionalTime(reidentification.closedAt) ||
    !isOptionalTime(reidentification.expiresAt)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({
    ...reidentification,
    auditRecordIds: records.map((record) => record.id as string),
  } as unknown as Reidentification);
}
