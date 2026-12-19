import type { ICatalogVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { catalogToolStateOf } from "./catalogToolStateOf.ts";

/**
 * The servers whose target system the person still has to connect their
 * account to before they can call the tools of `virtualServer`: one entry
 * per server, for tools they may use otherwise, in the order of the tools.
 * @param virtualServer The virtual server with its tools.
 * @returns The servers, each with its id and name.
 */
export function serversToConnectOf(
  virtualServer: Pick<ICatalogVirtualServer, "tools">,
): { readonly serverId: string; readonly serverName: string }[] {
  const servers = new Map<string, string>();
  for (const tool of virtualServer.tools)
    if (catalogToolStateOf(tool) === "connect" && !servers.has(tool.serverId))
      servers.set(tool.serverId, tool.serverName);
  return [...servers].map(([serverId, serverName]) => ({ serverId, serverName }));
}
