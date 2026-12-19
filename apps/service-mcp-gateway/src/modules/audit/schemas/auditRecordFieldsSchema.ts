import { z } from "zod";
import { AUDIT_DECISIONS } from "../constants/AUDIT_DECISIONS.ts";
import { AUDIT_OUTCOMES } from "../constants/AUDIT_OUTCOMES.ts";
import { AUDIT_REASONS } from "../../../constants/AUDIT_REASONS.ts";
import { auditInputRequestSchema } from "./auditInputRequestSchema.ts";

/**
 * zod twin of `AuditRecordFields`: the fields of a record that the audit
 * API and exports show. Never the client's id or name, the trace id or
 * a user id; a user is named by their pseudonym only, a client by its label.
 */
export const auditRecordFieldsSchema = z.strictObject({
  tenantId: z.string(),
  startedAt: z.iso.datetime({ offset: true }),
  finishedAt: z.iso.datetime({ offset: true }).nullable(),
  principalType: z.enum(["user", "service_account"]),
  principal: z.string(),
  client: z.string().nullable(),
  method: z.enum(["tools/call", "prompts/get", "resources/read", "completion/complete"]),
  itemType: z.enum(["tool", "prompt", "resource"]),
  exposedName: z.string().nullable(),
  upstreamName: z.string().nullable(),
  definitionHash: z.string().nullable(),
  decision: z.enum(AUDIT_DECISIONS),
  reason: z.enum(AUDIT_REASONS),
  permission: z.string().nullable(),
  credentialKind: z.enum(["personal", "shared", "none"]).nullable(),
  outcome: z.enum(AUDIT_OUTCOMES).nullable(),
  errorCode: z.number().int().nullable(),
  upstreamError: z.boolean(), // oxlint-disable-line fundus/names -- API attribute and stored column, renamed with the wire names (FUN-262)
  rounds: z.number().int(),
  inputRequests: z.array(auditInputRequestSchema),
  durationMs: z.number().int().nullable(),
  upstreamDurationMs: z.number().int().nullable(),
  requestBytes: z.number().int(),
  responseBytes: z.number().int().nullable(),
});
