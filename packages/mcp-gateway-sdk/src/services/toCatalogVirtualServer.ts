import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isNullableString } from "./isNullableString.ts";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { ICatalogVirtualServer } from "../interfaces/ICatalogVirtualServer.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";

/** The reasons a tool is not usable, and `null` for a usable one. */
const REASONS: readonly unknown[] = [
  "stopped",
  "awaiting_approval",
  "server_unavailable",
  "unavailable",
  "permission_missing",
  null,
];

/** The states of a tool's personal connection. */
const CONNECTIONS: readonly unknown[] = ["not_required", "missing", "connected"];

/** Whether a value is a text in English and German. */
function isLocalizedText(value: unknown): boolean {
  return isRecord(value) && typeof value["en"] === "string" && typeof value["de"] === "string";
}

/** Whether a tool of the catalog holds its ids, names, title and descriptions. */
function hasNames(tool: Readonly<Record<string, unknown>>): boolean {
  return (
    typeof tool["toolId"] === "string" &&
    typeof tool["exposedName"] === "string" &&
    typeof tool["name"] === "string" &&
    isNullableString(tool["title"]) &&
    isLocalizedText(tool["description"]) &&
    (tool["descriptionSource"] === "template" || tool["descriptionSource"] === "server")
  );
}

/** Whether a tool of the catalog holds its server, its usability with the reason and its connection. */
function hasUsability(tool: Readonly<Record<string, unknown>>): boolean {
  return (
    typeof tool["serverId"] === "string" &&
    typeof tool["serverName"] === "string" &&
    typeof tool["isUsable"] === "boolean" &&
    REASONS.includes(tool["reason"]) &&
    tool["isUsable"] === (tool["reason"] === null) &&
    CONNECTIONS.includes(tool["connection"])
  );
}

/** Whether a value is a tool of the catalog with what a caller decides on. */
function isCatalogTool(tool: unknown): boolean {
  return isRecord(tool) && hasNames(tool) && hasUsability(tool);
}

/**
 * Whether the attributes of a catalog virtual server hold its names, its
 * documented MCP path and every tool with what a caller decides on.
 */
function isCatalogVirtualServer(
  virtualServer: IResourceAttributes,
): virtualServer is IResourceAttributes & Omit<ICatalogVirtualServer, "mcpUrl"> {
  return (
    typeof virtualServer.name === "string" &&
    typeof virtualServer.slug === "string" &&
    typeof virtualServer.description === "string" &&
    // The documented path only: an answer must not send clients to another origin.
    virtualServer.mcpPath === `/api/mcp-gateway/v1/mcp/${virtualServer.slug}` &&
    Array.isArray(virtualServer.tools) &&
    virtualServer.tools.every(isCatalogTool)
  );
}

/**
 * The virtual server of a `catalog-virtual-servers` resource object, with
 * `mcpUrl`: its `mcpPath` at `origin`, the tenant origin the client calls.
 * Every tool's descriptions, usability, reason and connection are checked;
 * anything else is a malformed answer of `operation`.
 *
 * @param value - The resource object as the gateway answered it.
 * @param operation - The operation that read it, for the error.
 * @param origin - The tenant origin the client calls, which `mcpUrl` is resolved against.
 * @returns The virtual server, or `internal` (`502`) for a malformed answer.
 */
export function toCatalogVirtualServer(
  value: unknown,
  operation: string,
  origin: string,
): IResult<ICatalogVirtualServer, ApiError> {
  const virtualServerResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation,
    type: "catalog-virtual-servers",
  });
  if (!virtualServerResource.isOk) return virtualServerResource;
  const virtualServer = virtualServerResource.value;
  if (!isCatalogVirtualServer(virtualServer)) return err(jsonApi.malformedAnswer(operation));
  return ok({ ...virtualServer, mcpUrl: new URL(virtualServer.mcpPath, origin).href });
}
