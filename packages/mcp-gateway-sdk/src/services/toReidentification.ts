import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import type { IReidentification } from "../interfaces/IReidentification.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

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
  return isRecord(value) && value["type"] === "user" && typeof value["id"] === "string";
}

/** Whether a value is the decision of a re-identification, or `null` while it waits. */
function isDecision(value: unknown): boolean {
  if (value === null) return true;
  return (
    isRecord(value) &&
    isUser(value["approver"]) &&
    (value["outcome"] === "approved" || value["outcome"] === "rejected") &&
    (value["comment"] === null || typeof value["comment"] === "string") &&
    isTime(value["decidedAt"])
  );
}

/** Whether the attributes of a re-identification hold everything a caller decides on. */
function isReidentification(
  reidentification: IResourceAttributes,
): reidentification is IResourceAttributes & Omit<IReidentification, "auditRecordIds"> {
  return (
    STATUSES.includes(reidentification.status) &&
    typeof reidentification.pseudonym === "string" &&
    typeof reidentification.reason === "string" &&
    isUser(reidentification.requester) &&
    isDecision(reidentification.decision) &&
    isTime(reidentification.createdAt) &&
    isOptionalTime(reidentification.approvedAt) &&
    isOptionalTime(reidentification.revealedAt) &&
    isOptionalTime(reidentification.closedAt) &&
    isOptionalTime(reidentification.expiresAt)
  );
}

/**
 * The ids of the audit records a re-identification cites, from its
 * `auditRecords` relationship.
 *
 * @param relationship - The relationship as the gateway answered it.
 * @returns The ids, or `undefined` when the relationship is malformed.
 */
function auditRecordIdsOf(relationship: unknown): readonly string[] | undefined {
  const records = isRecord(relationship) ? relationship["data"] : undefined;
  if (!Array.isArray(records)) return undefined;
  const ids: string[] = [];
  for (const record of records) {
    if (!isRecord(record) || record["type"] !== "audit-records" || typeof record["id"] !== "string") {
      return undefined;
    }
    ids.push(record["id"]);
  }
  return ids;
}

/**
 * The re-identification of a `reidentifications` resource object, with
 * the ids of the audit records it cites. Every attribute a caller decides
 * on is checked; anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The re-identification, or `internal` (`502`) for a malformed answer.
 */
export function toReidentification(value: unknown, operation: string): IResult<IReidentification, ApiError> {
  const reidentificationResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation,
    type: "reidentifications",
  });
  if (!reidentificationResource.isOk) return reidentificationResource;
  const reidentification = reidentificationResource.value;
  // `toResource` keeps attributes and id only; the cited records are a relationship of the resource object.
  const auditRecordIds = auditRecordIdsOf(relationshipsOf(value)["auditRecords"]);
  if (!isReidentification(reidentification) || auditRecordIds === undefined) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ ...reidentification, auditRecordIds });
}
