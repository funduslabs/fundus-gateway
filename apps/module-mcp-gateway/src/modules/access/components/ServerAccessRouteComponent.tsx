import { useParams } from "@tanstack/react-router";
import { ServerAccessPage } from "./ServerAccessPage.tsx";

/**
 * `/mcp-gateway/access/servers/$serverId`.
 * @returns The access page of the server the path names.
 */
export function ServerAccessRouteComponent() {
  const { serverId = "" } = useParams({ strict: false });
  return <ServerAccessPage serverId={serverId} />;
}
