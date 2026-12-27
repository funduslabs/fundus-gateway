import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import { uncheckedSchema } from "../schemas/uncheckedSchema.ts";
import type { IAuditRecord } from "../interfaces/IAuditRecord.ts";

/** An explanation the client can show: a rule it knows and a summary. */
const explanationSchema = z.object({
  rule: z.enum([
    "granted",
    "observe_mode",
    "permission_missing",
    "awaiting_approval",
    "stopped",
    "server_unchecked",
    "connection_missing",
    "invalid_request",
    "input_refused",
  ]),
  permission: uncheckedSchema<IAuditRecord["explanation"]["permission"]>(),
  summary: z.string(),
  nextStep: uncheckedSchema<IAuditRecord["explanation"]["nextStep"]>(),
});

/**
 * The attributes of an audit record with its id: the decision, the
 * explanation, the principal and the client's label checked, the others
 * passed on as the gateway sent them.
 */
const auditRecordSchema: z.ZodType<
  Omit<IAuditRecord, "virtualServerId" | "serverId" | "toolId" | "promptId">
> = z.object({
  id: z.string(),
  tenantId: uncheckedSchema<IAuditRecord["tenantId"]>(),
  startedAt: uncheckedSchema<IAuditRecord["startedAt"]>(),
  finishedAt: uncheckedSchema<IAuditRecord["finishedAt"]>(),
  principalType: uncheckedSchema<IAuditRecord["principalType"]>(),
  principal: z.string(),
  client: z.string().nullable(),
  method: uncheckedSchema<IAuditRecord["method"]>(),
  itemType: uncheckedSchema<IAuditRecord["itemType"]>(),
  exposedName: uncheckedSchema<IAuditRecord["exposedName"]>(),
  upstreamName: uncheckedSchema<IAuditRecord["upstreamName"]>(),
  definitionHash: uncheckedSchema<IAuditRecord["definitionHash"]>(),
  decision: z.enum(["allowed", "denied", "observed"]),
  reason: uncheckedSchema<IAuditRecord["reason"]>(),
  permission: uncheckedSchema<IAuditRecord["permission"]>(),
  credentialKind: uncheckedSchema<IAuditRecord["credentialKind"]>(),
  outcome: uncheckedSchema<IAuditRecord["outcome"]>(),
  errorCode: uncheckedSchema<IAuditRecord["errorCode"]>(),
  isUpstreamError: uncheckedSchema<IAuditRecord["isUpstreamError"]>(),
  rounds: uncheckedSchema<IAuditRecord["rounds"]>(),
  inputRequests: uncheckedSchema<IAuditRecord["inputRequests"]>(),
  durationMs: uncheckedSchema<IAuditRecord["durationMs"]>(),
  upstreamDurationMs: uncheckedSchema<IAuditRecord["upstreamDurationMs"]>(),
  requestBytes: uncheckedSchema<IAuditRecord["requestBytes"]>(),
  responseBytes: uncheckedSchema<IAuditRecord["responseBytes"]>(),
  explanation: explanationSchema,
});

/**
 * The audit record of an `audit-records` resource object, with the ids of
 * its virtual server, server, tool and prompt. The decision, the
 * explanation, the principal and the client's label are checked; anything else is a malformed
 * answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The audit record, or `internal` (`502`) for a malformed answer.
 */
export function toAuditRecord(value: unknown, operation: string): IResult<IAuditRecord, IApiError> {
  const relationships = relationshipsOf(value);
  const record = jsonApi.toResource(value, { operation, type: "audit-records", schema: auditRecordSchema });
  if (!record.isOk) return record;
  const virtualServerId = relatedId(relationships["virtualServer"], "virtual-servers");
  const serverId = relatedId(relationships["server"], "servers");
  const toolId = relatedId(relationships["tool"], "tools");
  const promptId = relatedId(relationships["prompt"], "prompts");
  if (
    typeof virtualServerId !== "string" ||
    serverId === undefined ||
    toolId === undefined ||
    promptId === undefined
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ ...record.value, virtualServerId, serverId, toolId, promptId });
}
