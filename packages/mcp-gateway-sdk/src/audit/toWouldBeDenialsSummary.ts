import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { WouldBeDenials } from "../interfaces/WouldBeDenials.ts";
import type { WouldBeDenialsSummary } from "../interfaces/WouldBeDenialsSummary.ts";

/** Whether a value is a count. */
function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** A value as an object's members; `undefined` for anything but a non-null object. */
function membersOf(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** Whether a value is a timestamp. */
function isTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** The id of a to-one relationship of `type`, `null` for an empty one, `undefined` when malformed. */
function relatedId(relationship: unknown, type: string): string | null | undefined {
  const members = membersOf(relationship);
  if (members === undefined) return undefined;
  if (members["data"] === null) return null;
  const identifier = membersOf(members["data"]);
  return identifier?.["type"] === type && typeof identifier["id"] === "string" ? identifier["id"] : undefined;
}

/** One group of a `would-be-denials` document; anything malformed is a malformed answer of `operation`. */
function toWouldBeDenials(value: unknown, operation: string): IResult<WouldBeDenials, ApiError> {
  const resource = membersOf(value);
  const attributes = membersOf(resource?.["attributes"]);
  const relationships = membersOf(resource?.["relationships"]);
  const serverId = relatedId(relationships?.["server"], "servers");
  const toolId = relatedId(relationships?.["tool"], "tools");
  if (
    resource === undefined ||
    resource["type"] !== "would-be-denials" ||
    typeof resource["id"] !== "string" ||
    attributes === undefined ||
    !isCount(attributes["calls"]) ||
    !isCount(attributes["people"]) ||
    (attributes["toolName"] !== null && typeof attributes["toolName"] !== "string") ||
    !isTime(attributes["firstCalledAt"]) ||
    !isTime(attributes["lastCalledAt"]) ||
    typeof serverId !== "string" ||
    toolId === undefined
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({
    ...(attributes as Omit<WouldBeDenials, "id" | "serverId" | "toolId">),
    id: resource["id"],
    serverId,
    toolId,
  });
}

/** The summary of a `WouldBeDenialsListDocument`: its groups and the totals of its `meta`. */
export function toWouldBeDenialsSummary(
  body: unknown,
  operation: string,
): IResult<WouldBeDenialsSummary, ApiError> {
  const document = membersOf(body);
  const data = document?.["data"];
  const meta = membersOf(document?.["meta"]);
  if (
    !Array.isArray(data) ||
    meta === undefined ||
    !isTime(meta["from"]) ||
    !isTime(meta["to"]) ||
    (meta["groupBy"] !== "tool" && meta["groupBy"] !== "server") ||
    !isCount(meta["calls"]) ||
    !isCount(meta["people"]) ||
    !isCount(meta["tools"]) ||
    !isCount(meta["servers"]) ||
    typeof meta["truncated"] !== "boolean"
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const groups: WouldBeDenials[] = [];
  for (const value of data) {
    const group = toWouldBeDenials(value, operation);
    if (!group.isOk) return group;
    groups.push(group.value);
  }
  return ok({ ...(meta as Omit<WouldBeDenialsSummary, "groups">), groups });
}
