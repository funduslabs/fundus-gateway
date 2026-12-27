import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import { jsonObjectSchema } from "../schemas/jsonObjectSchema.ts";
import { timestampSchema } from "../schemas/timestampSchema.ts";
import { uncheckedSchema } from "../schemas/uncheckedSchema.ts";
import type { IApproval } from "../interfaces/IApproval.ts";

/** A principal as approvals name it: a user, a service account or the system. */
const actorSchema = z.object({
  type: z.enum(["user", "service_account", "system"]),
  id: z.string(),
});

/** A tool an approval covers. */
const toolSchema = z.object({ id: z.string(), name: z.string(), exposedName: z.string() });

/** A tool definition with its hash. */
const definitionSchema = z.object({ definition: jsonObjectSchema, definitionHash: z.string() });

/** The snapshot of a server's request: the server with its tools and their definitions. */
const serverSnapshotSchema = z.object({
  url: z.string(),
  credentialMode: z.string(),
  tools: z.array(toolSchema.extend({ definition: jsonObjectSchema.nullable(), definitionHash: z.string() })),
});

/** The snapshot of a tool's request: the tool with the definitions of its diff. */
const toolSnapshotSchema = z.object({
  // A snapshot with a `url` is a server's: one that is not a valid server's snapshot is no tool's either.
  url: z.never().optional(),
  serverId: z.string(),
  tool: toolSchema,
  change: z.enum(["added", "changed"]),
  previous: definitionSchema.nullable(),
  current: definitionSchema,
  changedFields: z.array(z.string()),
});

/** A suspicious passage of a tool definition; a reason this version does not know stays as the gateway sent it. */
const findingSchema = z.object({
  toolId: z.string(),
  pointer: z.string(),
  reason: z.custom<NonNullable<IApproval["findings"]>[number]["reason"]>(
    (value) => typeof value === "string",
  ),
  before: z.string(),
  passage: z.string(),
  after: z.string(),
});

/** One decision of an approval request. */
const decisionSchema = z.object({
  approver: actorSchema,
  outcome: z.enum(["approved", "rejected"]),
  reason: z.string().nullable(),
  decidedAt: timestampSchema,
  isByRequester: z.boolean(),
});

/**
 * The attributes of an approval request with its id: everything a caller
 * decides on (status, subject type, requester, author, decisions, snapshot, findings,
 * times) checked, the policy as an object and the warnings as strings.
 */
const approvalSchema: z.ZodType<Omit<IApproval, "subject">> = z.object({
  id: z.string(),
  subjectType: z.enum(["servers", "tools"]),
  status: z.enum(["pending", "approved", "rejected", "withdrawn", "expired"]),
  requester: actorSchema,
  author: actorSchema.nullable(),
  reason: z.string(),
  policy: z.object({
    requiredApprovals: uncheckedSchema<IApproval["policy"]["requiredApprovals"]>(),
    separation: uncheckedSchema<IApproval["policy"]["separation"]>(),
    decisionReason: uncheckedSchema<IApproval["policy"]["decisionReason"]>(),
  }),
  snapshot: z.union([serverSnapshotSchema, toolSnapshotSchema]),
  warnings: z.custom<IApproval["warnings"]>(
    (value) => Array.isArray(value) && value.every((warning) => typeof warning === "string"),
  ),
  findings: z.array(findingSchema).nullable(),
  decisions: z.array(decisionSchema),
  createdAt: timestampSchema,
  closedAt: timestampSchema.nullable(),
  closedBy: uncheckedSchema<IApproval["closedBy"]>(),
  withdrawalReason: uncheckedSchema<IApproval["withdrawalReason"]>(),
});

/**
 * The approval of an `approvals` resource object, with its subject. Every
 * attribute a caller decides on is checked (status, subject, requester,
 * decisions, times); anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The approval request, or `internal` (`502`) for a malformed answer.
 */
export function toApproval(value: unknown, operation: string): IResult<IApproval, IApiError> {
  const resource = jsonApi.toResource(value, { operation, type: "approvals", schema: approvalSchema });
  if (!resource.isOk) return resource;
  const approval = resource.value;
  // `toResource` keeps attributes and id only; the subject is a relationship of the resource object.
  const relationship = relationshipsOf(value)["subject"];
  const subject = isRecord(relationship) ? relationship["data"] : undefined;
  if (!isRecord(subject) || subject["type"] !== approval.subjectType || typeof subject["id"] !== "string") {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ ...approval, subject: { type: approval.subjectType, id: subject["id"] } });
}
