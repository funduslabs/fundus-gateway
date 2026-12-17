import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { AuditRecord } from "../interfaces/AuditRecord.ts";

/** Decisions the client knows. */
const DECISIONS: readonly unknown[] = ["allowed", "denied", "observed"];

/** Rules of an explanation the client knows. */
const RULES: readonly unknown[] = [
  "granted",
  "observe_mode",
  "permission_missing",
  "awaiting_approval",
  "stopped",
  "server_unchecked",
  "connection_missing",
  "invalid_request",
  "input_refused",
];

/** The id of a to-one relationship of `type`, `null` for empty data; `undefined` when malformed. */
function relatedId(relationship: unknown, type: string): string | null | undefined {
  if (typeof relationship !== "object" || relationship === null) return undefined;
  const { data } = relationship as { data?: unknown };
  if (data === null) return null;
  const { type: dataType, id } = (data ?? {}) as { type?: unknown; id?: unknown };
  return dataType === type && typeof id === "string" ? id : undefined;
}

/** Whether a value is an explanation the client can show. */
function isExplanation(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const { rule, summary } = value as { rule?: unknown; summary?: unknown };
  return RULES.includes(rule) && typeof summary === "string";
}

/**
 * The audit record of an `audit-records` resource object, with the ids of
 * its virtual server, server, tool and prompt. The decision, the
 * explanation, the principal and the client's label are checked; anything else is a malformed
 * answer of `operation`.
 */
export function toAuditRecord(value: unknown, operation: string): IResult<AuditRecord, ApiError> {
  const relationships = (value as { relationships?: Record<string, unknown> } | null)?.relationships ?? {};
  const recordResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "audit-records",
  });
  if (!recordResource.isOk) return recordResource;
  const record = recordResource.value;
  const virtualServerId = relatedId(relationships["virtualServer"], "virtual-servers");
  const serverId = relatedId(relationships["server"], "servers");
  const toolId = relatedId(relationships["tool"], "tools");
  const promptId = relatedId(relationships["prompt"], "prompts");
  if (
    !DECISIONS.includes(record.decision) ||
    !isExplanation(record.explanation) ||
    typeof record.principal !== "string" ||
    (record.client !== null && typeof record.client !== "string") ||
    typeof virtualServerId !== "string" ||
    serverId === undefined ||
    toolId === undefined ||
    promptId === undefined
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, ...flat } = record;
  return ok({ ...flat, virtualServerId, serverId, toolId, promptId } as unknown as AuditRecord);
}
