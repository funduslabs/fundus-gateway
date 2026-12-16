import type { CatalogVirtualServer } from "@fundusstack/mcp-gateway-sdk";

/** A tool of the catalog. */
export type CatalogTool = CatalogVirtualServer["tools"][number];

/**
 * What a person sees of a tool: `ready` to call, `connect` when they may
 * call it once their own account at its target system is connected, or why
 * they cannot use it.
 */
export type CatalogToolState = "ready" | "connect" | NonNullable<CatalogTool["reason"]>;

/** The state of a tool for the person. */
export function catalogToolStateOf(tool: CatalogTool): CatalogToolState {
  if (tool.reason !== null) return tool.reason;
  return tool.connection === "missing" ? "connect" : "ready";
}

/** The tool's catalog description in the console's language; German falls back to English when empty. */
export function catalogDescriptionOf(tool: CatalogTool, language: string): string {
  return language === "de" && tool.description.de !== "" ? tool.description.de : tool.description.en;
}

/**
 * The servers whose target system the person still has to connect their
 * account to before they can call the tools of `virtualServer`: one entry
 * per server, for tools they may use otherwise, in the order of the tools.
 */
export function serversToConnectOf(
  virtualServer: Pick<CatalogVirtualServer, "tools">,
): { readonly serverId: string; readonly serverName: string }[] {
  const servers = new Map<string, string>();
  for (const tool of virtualServer.tools)
    if (catalogToolStateOf(tool) === "connect" && !servers.has(tool.serverId))
      servers.set(tool.serverId, tool.serverName);
  return [...servers].map(([serverId, serverName]) => ({ serverId, serverName }));
}

/** The tools in the order a person reads them: those they can use first, then the others, each by exposed name. */
export function catalogToolsInOrder(tools: readonly CatalogTool[]): CatalogTool[] {
  const rank = (tool: CatalogTool) => (tool.reason === null ? 0 : 1);
  return tools.toSorted(
    (left, right) => rank(left) - rank(right) || left.exposedName.localeCompare(right.exposedName),
  );
}
