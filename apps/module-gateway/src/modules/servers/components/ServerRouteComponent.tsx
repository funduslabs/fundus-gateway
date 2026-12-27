import { useParams } from "@tanstack/react-router";
import { ServerPage } from "./ServerPage.tsx";
import type { ReactElement } from "react";

/**
 * `/gateway/servers/$serverId`.
 * @returns The page of the server the path names.
 */
export function ServerRouteComponent(): ReactElement {
  const { serverId = "" } = useParams({ strict: false });
  return <ServerPage serverId={serverId} />;
}
