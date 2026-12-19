import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import { relationshipsOf } from "./relationshipsOf.ts";
import type { IAuditRecord } from "../interfaces/IAuditRecord.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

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

/** Whether a value is an explanation the client can show. */
function isExplanation(value: unknown): boolean {
  return isRecord(value) && RULES.includes(value["rule"]) && typeof value["summary"] === "string";
}

/** Whether the attributes of an audit record hold the decision, the explanation, the principal and the client's label. */
function isAuditRecord(
  record: IResourceAttributes,
): record is IResourceAttributes &
  Omit<IAuditRecord, "virtualServerId" | "serverId" | "toolId" | "promptId"> {
  return (
    DECISIONS.includes(record.decision) &&
    isExplanation(record.explanation) &&
    typeof record.principal === "string" &&
    (record.client === null || typeof record.client === "string")
  );
}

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
export function toAuditRecord(value: unknown, operation: string): IResult<IAuditRecord, ApiError> {
  const relationships = relationshipsOf(value);
  const recordResource = jsonApi.toResource<IResourceAttributes>(value, {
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
    !isAuditRecord(record) ||
    typeof virtualServerId !== "string" ||
    serverId === undefined ||
    toolId === undefined ||
    promptId === undefined
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, ...flat } = record;
  return ok({ ...flat, virtualServerId, serverId, toolId, promptId });
}
