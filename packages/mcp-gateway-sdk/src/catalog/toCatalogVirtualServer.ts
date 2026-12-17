import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { CatalogVirtualServer } from "../interfaces/CatalogVirtualServer.ts";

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
  if (typeof value !== "object" || value === null) return false;
  const text = value as Record<string, unknown>;
  return typeof text.en === "string" && typeof text.de === "string";
}

/** Whether a value is a tool of the catalog with what a caller decides on. */
function isCatalogTool(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const tool = value as Record<string, unknown>;
  return (
    typeof tool.toolId === "string" &&
    typeof tool.exposedName === "string" &&
    typeof tool.name === "string" &&
    (tool.title === null || typeof tool.title === "string") &&
    isLocalizedText(tool.description) &&
    (tool.descriptionSource === "template" || tool.descriptionSource === "server") &&
    typeof tool.serverId === "string" &&
    typeof tool.serverName === "string" &&
    typeof tool.usable === "boolean" &&
    REASONS.includes(tool.reason) &&
    tool.usable === (tool.reason === null) &&
    CONNECTIONS.includes(tool.connection)
  );
}

/**
 * The virtual server of a `catalog-virtual-servers` resource object, with
 * `mcpUrl`: its `mcpPath` at `origin`, the tenant origin the client calls.
 * Every tool's descriptions, usability, reason and connection are checked;
 * anything else is a malformed answer of `operation`.
 */
export function toCatalogVirtualServer(
  value: unknown,
  operation: string,
  origin: string,
): IResult<CatalogVirtualServer, ApiError> {
  const virtualServerResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "catalog-virtual-servers",
  });
  if (!virtualServerResource.isOk) return virtualServerResource;
  const virtualServer = virtualServerResource.value;
  if (
    typeof virtualServer.name !== "string" ||
    typeof virtualServer.slug !== "string" ||
    typeof virtualServer.description !== "string" ||
    // The documented path only: an answer must not send clients to another origin.
    virtualServer.mcpPath !== `/api/mcp-gateway/v1/mcp/${virtualServer.slug}` ||
    !Array.isArray(virtualServer.tools) ||
    !virtualServer.tools.every(isCatalogTool)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({
    ...(virtualServer as unknown as Omit<CatalogVirtualServer, "mcpUrl">),
    mcpUrl: new URL(virtualServer.mcpPath, origin).href,
  });
}
