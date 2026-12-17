import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { VirtualServer } from "../interfaces/VirtualServer.ts";

/** Whether a value is a timestamp. */
function isTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether a value is a selected tool with its names and availability. */
function isSelectedTool(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const tool = value as Record<string, unknown>;
  return (
    typeof tool.toolId === "string" &&
    typeof tool.serverId === "string" &&
    typeof tool.name === "string" &&
    typeof tool.exposedName === "string" &&
    typeof tool.available === "boolean"
  );
}

/**
 * The virtual server of a `virtual-servers` resource object. Every
 * attribute a caller decides on is checked (slug, tools, times); anything
 * else is a malformed answer of `operation`.
 */
export function toVirtualServer(value: unknown, operation: string): IResult<VirtualServer, ApiError> {
  const virtualServerResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "virtual-servers",
  });
  if (!virtualServerResource.isOk) return virtualServerResource;
  const virtualServer = virtualServerResource.value;
  if (
    typeof virtualServer.name !== "string" ||
    typeof virtualServer.slug !== "string" ||
    typeof virtualServer.description !== "string" ||
    !Array.isArray(virtualServer.tools) ||
    !virtualServer.tools.every(isSelectedTool) ||
    !isTime(virtualServer.createdAt) ||
    !isTime(virtualServer.updatedAt)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok(virtualServer as unknown as VirtualServer);
}
