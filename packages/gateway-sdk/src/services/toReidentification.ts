import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import { uncheckedSchema } from "../schemas/uncheckedSchema.ts";
import type { IReidentification } from "../interfaces/IReidentification.ts";

/** A user as re-identifications name them. */
const userSchema = z.object({ type: z.literal("user"), id: z.string() });

/** The attributes of a re-identification with its id: everything a caller decides on. */
const reidentificationSchema: z.ZodType<Omit<IReidentification, "auditRecordIds">> = z.object({
  id: z.string(),
  status: z.enum(["requested", "approved", "rejected", "revealed", "closed"]),
  closeReason: uncheckedSchema<IReidentification["closeReason"]>(),
  pseudonym: z.string(),
  reason: z.string(),
  requester: userSchema,
  // The decision, or `null` while it waits.
  decision: z
    .object({
      approver: userSchema,
      outcome: z.enum(["approved", "rejected"]),
      comment: z.string().nullable(),
      decidedAt: timestampSchema,
    })
    .nullable(),
  createdAt: timestampSchema,
  approvedAt: timestampSchema.nullable(),
  revealedAt: timestampSchema.nullable(),
  closedAt: timestampSchema.nullable(),
  expiresAt: timestampSchema.nullable(),
});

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
export function toReidentification(value: unknown, operation: string): IResult<IReidentification, IApiError> {
  const reidentification = jsonApi.toResource(value, {
    operation,
    type: "reidentifications",
    schema: reidentificationSchema,
  });
  if (!reidentification.isOk) return reidentification;
  // `toResource` keeps attributes and id only; the cited records are a relationship of the resource object.
  const auditRecordIds = auditRecordIdsOf(relationshipsOf(value)["auditRecords"]);
  if (auditRecordIds === undefined) return err(jsonApi.malformedAnswer(operation));
  return ok({ ...reidentification.value, auditRecordIds });
}
