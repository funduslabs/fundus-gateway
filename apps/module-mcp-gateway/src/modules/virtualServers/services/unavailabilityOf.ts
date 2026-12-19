import type { IServer, ITool, IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";

/**
 * Why clients do not see a selected tool, translated: its server is gone,
 * not approved, or no longer lists it, or its definition is not approved
 * (`toolStatus`). `undefined` when the tool is served.
 * @param tool The tool as the virtual server selects it.
 * @param servers The tenant's servers.
 * @param i18n The console's texts.
 * @param toolStatus The approval of the tool's definition, when it is known.
 * @returns Why clients do not see the tool, or `undefined`.
 */
export function unavailabilityOf(
  tool: IVirtualServer["tools"][number],
  servers: readonly IServer[],
  i18n: IConsoleI18n,
  toolStatus?: ITool["status"],
): string | undefined {
  if (tool.isAvailable) {
    return toolStatus === undefined || toolStatus === "approved"
      ? undefined
      : i18n.t(`pages.virtualServers.status.tool_${toolStatus}`);
  }
  const server = servers.find((candidate) => candidate.id === tool.serverId);
  if (server === undefined) return i18n.t("pages.virtualServers.status.serverRemoved");
  if (server.status === "approved") return i18n.t("pages.virtualServers.status.toolRemoved");
  return i18n.t(`pages.virtualServers.status.server_${server.status}`);
}
