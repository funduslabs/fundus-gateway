import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";
import type { IVirtualServer } from "../interfaces/IVirtualServer.ts";

/** Whether a value is a timestamp. */
function isTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/** Whether a value is a selected tool with its names and availability. */
function isSelectedTool(tool: unknown): boolean {
  return (
    isRecord(tool) &&
    typeof tool.toolId === "string" &&
    typeof tool.serverId === "string" &&
    typeof tool.name === "string" &&
    typeof tool.exposedName === "string" &&
    typeof tool.isAvailable === "boolean"
  );
}

/** Whether the attributes of a virtual server hold its slug, tools and times. */
function isVirtualServer(
  virtualServer: IResourceAttributes,
): virtualServer is IResourceAttributes & IVirtualServer {
  return (
    typeof virtualServer.name === "string" &&
    typeof virtualServer.slug === "string" &&
    typeof virtualServer.description === "string" &&
    Array.isArray(virtualServer.tools) &&
    virtualServer.tools.every(isSelectedTool) &&
    isTime(virtualServer.createdAt) &&
    isTime(virtualServer.updatedAt)
  );
}

/**
 * The virtual server of a `virtual-servers` resource object. Every
 * attribute a caller decides on is checked (slug, tools, times); anything
 * else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @returns The virtual server, or `internal` (`502`) for a malformed answer.
 */
export function toVirtualServer(value: unknown, operation: string): IResult<IVirtualServer, ApiError> {
  const virtualServerResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation,
    type: "virtual-servers",
  });
  if (!virtualServerResource.isOk) return virtualServerResource;
  const virtualServer = virtualServerResource.value;
  if (!isVirtualServer(virtualServer)) return err(jsonApi.malformedAnswer(operation));
  return ok(virtualServer);
}
