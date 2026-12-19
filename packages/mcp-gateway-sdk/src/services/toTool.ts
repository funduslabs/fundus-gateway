import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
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

/** Whether the attributes of a tool hold its names, input schema and pin. */
function isTool(tool: IResourceAttributes): tool is IResourceAttributes & ITool {
  return (
    typeof tool.name === "string" &&
    typeof tool.exposedName === "string" &&
    isRecord(tool.inputSchema) &&
    (tool.outputSchema === null || isRecord(tool.outputSchema)) &&
    (tool.annotations === null || isRecord(tool.annotations)) &&
    (tool.title === null || typeof tool.title === "string") &&
    (tool.description === null || typeof tool.description === "string") &&
    STATUSES.includes(tool.status) &&
    typeof tool.definitionHash === "string" &&
    (tool.approvedDefinitionHash === null || typeof tool.approvedDefinitionHash === "string") &&
    (tool.approvedAt === null || isTime(tool.approvedAt)) &&
    isTime(tool.createdAt) &&
    isTime(tool.updatedAt)
  );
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
