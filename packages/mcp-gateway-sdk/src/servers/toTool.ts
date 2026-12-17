import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { Tool } from "../interfaces/Tool.ts";

/** The operation `toTool` reads, for errors. */
const operation = "GET /v1/servers/{id}/tools";

/** Whether a value is a timestamp. */
function isTime(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether a value is a JSON object (not an array). */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Statuses of a tool's definition the client knows. */
const STATUSES: readonly unknown[] = ["pending_approval", "approved", "changed", "rejected"];

/** The tool of a `tools` resource object; one without its names, input schema or pin is a malformed answer. */
export function toTool(value: unknown): IResult<Tool, ApiError> {
  const toolResource = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "tools" });
  if (!toolResource.isOk) return toolResource;
  const tool = toolResource.value;
  if (
    typeof tool.name !== "string" ||
    typeof tool.exposedName !== "string" ||
    !isObject(tool.inputSchema) ||
    (tool.outputSchema !== null && !isObject(tool.outputSchema)) ||
    (tool.annotations !== null && !isObject(tool.annotations)) ||
    (tool.title !== null && typeof tool.title !== "string") ||
    (tool.description !== null && typeof tool.description !== "string") ||
    !STATUSES.includes(tool.status) ||
    typeof tool.definitionHash !== "string" ||
    (tool.approvedDefinitionHash !== null && typeof tool.approvedDefinitionHash !== "string") ||
    (tool.approvedAt !== null && !isTime(tool.approvedAt)) ||
    !isTime(tool.createdAt) ||
    !isTime(tool.updatedAt)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, ...flat } = tool;
  return ok(flat as unknown as Tool);
}
