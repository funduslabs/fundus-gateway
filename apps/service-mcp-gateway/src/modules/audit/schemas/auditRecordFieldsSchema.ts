import { z } from "zod";
import { auditDecisions, auditOutcomes, auditReasons } from "../auditConstants.ts";
import { auditInputRequestSchema } from "./auditInputRequestSchema.ts";

/**
 * zod twin of `AuditRecordFields`: the fields of a record that the audit
 * API and exports show (ADR 0003 §1, §7). Never the client, the trace id or
 * a user id; a user is named by their pseudonym only.
 */
export const auditRecordFieldsSchema = z.strictObject({
  tenantId: z.string(),
  startedAt: z.iso.datetime({ offset: true }),
  finishedAt: z.iso.datetime({ offset: true }).nullable(),
  principalType: z.enum(["user", "service_account"]),
  principal: z.string(),
  method: z.enum(["tools/call", "prompts/get", "resources/read", "completion/complete"]),
  itemType: z.enum(["tool", "prompt", "resource"]),
  exposedName: z.string().nullable(),
  upstreamName: z.string().nullable(),
  definitionHash: z.string().nullable(),
  decision: z.enum(auditDecisions),
  reason: z.enum(auditReasons),
  permission: z.string().nullable(),
  credentialKind: z.enum(["personal", "shared", "none"]).nullable(),
  outcome: z.enum(auditOutcomes).nullable(),
  errorCode: z.number().int().nullable(),
  upstreamError: z.boolean(),
  rounds: z.number().int(),
  inputRequests: z.array(auditInputRequestSchema),
  durationMs: z.number().int().nullable(),
  upstreamDurationMs: z.number().int().nullable(),
  requestBytes: z.number().int(),
  responseBytes: z.number().int().nullable(),
});
