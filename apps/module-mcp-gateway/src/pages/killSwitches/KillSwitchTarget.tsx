import type { KillSwitch } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@funduslabs/module-sdk";
import { Code, Link } from "@funduslabs/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { PrincipalName } from "../../console/PrincipalName.tsx";
import { useConsolePath } from "../../console/useConsolePath.ts";
import { useAllServers, useAllServerTools } from "../virtualServers/useServerDirectory.ts";

/**
 * What a kill switch stops, named and linked to who has access to it: the
 * server, the tool with its server, or the person.
 */
export function KillSwitchTarget({ killSwitch }: { readonly killSwitch: KillSwitch }) {
  const { i18n } = usePlatform();
  const path = useConsolePath();
  const servers = useAllServers();
  const scope = i18n.t(`pages.killSwitches.scope.${killSwitch.scope}`);
  if (killSwitch.person !== null) {
    return (
      <>
        {scope}:{" "}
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
      {scope}:{" "}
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
