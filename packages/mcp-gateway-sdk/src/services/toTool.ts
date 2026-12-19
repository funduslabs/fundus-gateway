import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isNullableString } from "./isNullableString.ts";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";
import type { ITool } from "../interfaces/ITool.ts";

/** The operation `toTool` reads, for errors. */
const OPERATION = "GET /v1/servers/{id}/tools";

/** Statuses of a tool's definition the client knows. */
const STATUSES: readonly unknown[] = ["pending_approval", "approved", "changed", "rejected"];

/** Whether a value is a timestamp. */
function isTime(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether a value is a JSON object or `null`. */
function isNullableRecord(value: unknown): boolean {
  return value === null || isRecord(value);
}

/** Whether the attributes of a tool hold its names, schemas, annotations, title and description. */
function hasDefinition(tool: IResourceAttributes): boolean {
  return (
    typeof tool.name === "string" &&
    typeof tool.exposedName === "string" &&
    isRecord(tool.inputSchema) &&
    isNullableRecord(tool.outputSchema) &&
    isNullableRecord(tool.annotations) &&
    isNullableString(tool.title) &&
    isNullableString(tool.description)
  );
}

/** Whether the attributes of a tool hold its status, its pin and its times. */
function hasPin(tool: IResourceAttributes): boolean {
  return (
    STATUSES.includes(tool.status) &&
    typeof tool.definitionHash === "string" &&
    isNullableString(tool.approvedDefinitionHash) &&
    (tool.approvedAt === null || isTime(tool.approvedAt)) &&
    isTime(tool.createdAt) &&
    isTime(tool.updatedAt)
  );
}

/** Whether the attributes of a tool hold its names, input schema and pin. */
function isTool(tool: IResourceAttributes): tool is IResourceAttributes & ITool {
  return hasDefinition(tool) && hasPin(tool);
}

/**
 * The tool of a `tools` resource object; one without its names, input schema or pin is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The tool, or `internal` (`502`) for a malformed answer.
 */
export function toTool(value: unknown): IResult<ITool, ApiError> {
  const toolResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation: OPERATION,
    type: "tools",
  });
  if (!toolResource.isOk) return toolResource;
  const tool = toolResource.value;
  if (!isTool(tool)) return err(jsonApi.malformedAnswer(OPERATION));
  const { relationships: _relationships, ...flat } = tool;
  return ok(flat);
}
