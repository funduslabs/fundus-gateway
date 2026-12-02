import type { Server, VirtualServer } from "@funduslabs/mcp-gateway-sdk";
import type { PlatformI18n } from "@funduslabs/module-sdk";

/**
 * Why clients do not see a selected tool, translated: its server is gone,
 * not approved, or no longer lists it. `undefined` when the tool is
 * available.
 */
export function unavailabilityOf(
  tool: VirtualServer["tools"][number],
  servers: readonly Server[],
  i18n: PlatformI18n,
): string | undefined {
  if (tool.available) return undefined;
  const server = servers.find((candidate) => candidate.id === tool.serverId);
  if (server === undefined) return i18n.t("pages.virtualServers.status.serverRemoved");
  if (server.status === "approved") return i18n.t("pages.virtualServers.status.toolRemoved");
  return i18n.t(`pages.virtualServers.status.server_${server.status}`);
}
