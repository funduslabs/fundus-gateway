import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ServerAccessPage } from "./ServerAccessPage.tsx";

/**
 * `/mcp-gateway/access/servers/$serverId`.
 * @returns The access page of the server the path names.
 */
export function ServerAccessRouteComponent(): ReactElement {
  const { serverId = "" } = useParams({ strict: false });
  return <ServerAccessPage serverId={serverId} />;
}
