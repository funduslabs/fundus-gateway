import { jsonApi } from "../http/jsonApi.ts";
import type { CatalogVirtualServer } from "../interfaces/CatalogVirtualServer.ts";

/** The reasons a tool is not usable, and `null` for a usable one. */
const REASONS: readonly unknown[] = [
  "stopped",
  "awaiting_approval",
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
    typeof tool.usable === "boolean" &&
    REASONS.includes(tool.reason) &&
    tool.usable === (tool.reason === null) &&
    CONNECTIONS.includes(tool.connection)
  );
}

/**
 * The virtual server of a `catalog-virtual-servers` resource object. The
 * MCP URL and every tool's usability, reason and connection are checked;
 * anything else is a malformed answer of `operation`.
 */
export function toCatalogVirtualServer(value: unknown, operation: string): CatalogVirtualServer {
  const virtualServer = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "catalog-virtual-servers",
  });
  if (
    typeof virtualServer.name !== "string" ||
    typeof virtualServer.slug !== "string" ||
    typeof virtualServer.description !== "string" ||
    typeof virtualServer.mcpUrl !== "string" ||
    !URL.canParse(virtualServer.mcpUrl) ||
    !Array.isArray(virtualServer.tools) ||
    !virtualServer.tools.every(isCatalogTool)
  ) {
    throw jsonApi.malformedAnswer(operation);
  }
  return virtualServer as unknown as CatalogVirtualServer;
}
