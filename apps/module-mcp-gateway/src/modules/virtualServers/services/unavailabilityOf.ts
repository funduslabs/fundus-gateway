import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IUnavailabilityOfArgs } from "../interfaces/IUnavailabilityOfArgs.ts";

/**
 * Why clients do not see a selected tool, translated: its server is gone,
 * not approved, or no longer lists it, or its definition is not approved
 * (`toolStatus`). `undefined` when the tool is served.
 * @param args The tool, the tenant's servers and the approval of the tool's definition, when it is known.
 * @param i18n The console's texts.
 * @returns Why clients do not see the tool, or `undefined`.
 */
export function unavailabilityOf(
  { tool, servers, toolStatus }: IUnavailabilityOfArgs,
  i18n: IConsoleI18n,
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
