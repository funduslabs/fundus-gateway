import { Code, Link } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IKillSwitchTargetProps } from "../interfaces/IKillSwitchTargetProps.ts";
import type { ReactElement } from "react";

/**
 * What a kill switch stops, named and linked to who has access to it: the
 * server, the tool with its server, or the person.
 * @param props The kill switch.
 * @returns The kind of the target and its linked name.
 */
export function KillSwitchTarget({ killSwitch }: IKillSwitchTargetProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  const servers = useAllServers();
  const scope = i18n.fixed(`pages.killSwitches.scope.${killSwitch.scope}`);
  const separator = i18n.fixed("pages.killSwitches.targetSeparator");
  if (killSwitch.person !== null) {
    return (
      <>
        {scope}
        {separator}
        <Link asChild>
          <RouterLink
            to={path(consoleAreas.access, "subjects", killSwitch.person.type, killSwitch.person.id)}
          >
            <PrincipalName principal={killSwitch.person} />
          </RouterLink>
        </Link>
      </>
    );
  }
  const serverId = killSwitch.serverId ?? "";
  const serverName = servers.data?.find((server) => server.id === serverId)?.name ?? serverId;
  return (
    <>
      {scope}
      {separator}
      <Link asChild>
        <RouterLink to={path(consoleAreas.access, "servers", serverId)}>
          {killSwitch.toolId === null ? (
            serverName
          ) : (
            <ToolName serverId={serverId} toolId={killSwitch.toolId} />
          )}
        </RouterLink>
      </Link>
    </>
  );
}

/** A tool by the name clients see, once its server's tools are read. */
function ToolName({ serverId, toolId }: { readonly serverId: string; readonly toolId: string }) {
  const tools = useAllServerTools(serverId);
  return <Code>{tools.data?.find((tool) => tool.id === toolId)?.exposedName ?? toolId}</Code>;
}
