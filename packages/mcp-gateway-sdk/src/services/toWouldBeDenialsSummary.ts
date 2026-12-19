import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import { relatedId } from "./relatedId.ts";
import type { IWouldBeDenials } from "../interfaces/IWouldBeDenials.ts";
import type { IWouldBeDenialsSummary } from "../interfaces/IWouldBeDenialsSummary.ts";

/** Whether a value is a count. */
function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** Whether a value is a timestamp. */
function isTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether the attributes of a group of would-be denials hold its counts, tool name and times. */
function isGroupAttributes(
  attributes: unknown,
): attributes is Readonly<Record<string, unknown>> & Omit<IWouldBeDenials, "id" | "serverId" | "toolId"> {
  return (
    isRecord(attributes) &&
    isCount(attributes["calls"]) &&
    isCount(attributes["people"]) &&
    (attributes["toolName"] === null || typeof attributes["toolName"] === "string") &&
    isTime(attributes["firstCalledAt"]) &&
    isTime(attributes["lastCalledAt"])
  );
}

/** Whether the `meta` of a `would-be-denials` document holds its range, grouping and totals. */
function isSummaryMeta(
  meta: unknown,
): meta is Readonly<Record<string, unknown>> & Omit<IWouldBeDenialsSummary, "groups"> {
  return (
    isRecord(meta) &&
    isTime(meta["from"]) &&
    isTime(meta["to"]) &&
    (meta["groupBy"] === "tool" || meta["groupBy"] === "server") &&
    isCount(meta["calls"]) &&
    isCount(meta["people"]) &&
    isCount(meta["tools"]) &&
    isCount(meta["servers"]) &&
    typeof meta["hasMoreGroups"] === "boolean"
  );
}

/** One group of a `would-be-denials` document; anything malformed is a malformed answer of `operation`. */
function toWouldBeDenials(value: unknown, operation: string): IResult<IWouldBeDenials, ApiError> {
  const resource = isRecord(value) ? value : undefined;
  const attributes = resource?.["attributes"];
  const relationships = resource?.["relationships"];
  const serverId = relatedId(isRecord(relationships) ? relationships["server"] : undefined, "servers");
  const toolId = relatedId(isRecord(relationships) ? relationships["tool"] : undefined, "tools");
  if (
    resource === undefined ||
    resource["type"] !== "would-be-denials" ||
    typeof resource["id"] !== "string" ||
    !isGroupAttributes(attributes) ||
    typeof serverId !== "string" ||
    toolId === undefined
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ ...attributes, id: resource["id"], serverId, toolId });
}

/**
 * The summary of a `WouldBeDenialsListDocument`: its groups and the totals of its `meta`.
 *
 * @param body - The document as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The summary of the page, or `internal` (`502`) for a malformed answer.
 */
export function toWouldBeDenialsSummary(
  body: unknown,
  operation: string,
): IResult<IWouldBeDenialsSummary, ApiError> {
  const data = isRecord(body) ? body["data"] : undefined;
  const meta = isRecord(body) ? body["meta"] : undefined;
  if (!Array.isArray(data) || !isSummaryMeta(meta)) return err(jsonApi.malformedAnswer(operation));
  const groups: IWouldBeDenials[] = [];
  for (const value of data) {
    const group = toWouldBeDenials(value, operation);
    if (!group.isOk) return group;
    groups.push(group.value);
  }
  return ok({ ...meta, groups });
}
