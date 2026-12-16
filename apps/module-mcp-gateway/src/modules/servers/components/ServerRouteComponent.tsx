import { useParams } from "@tanstack/react-router";
import { ServerPage } from "./ServerPage.tsx";

/**
 * `/mcp-gateway/servers/$serverId`.
 * @returns The page of the server the path names.
 */
export function ServerRouteComponent() {
  const { serverId = "" } = useParams({ strict: false });
  return <ServerPage serverId={serverId} />;
}
