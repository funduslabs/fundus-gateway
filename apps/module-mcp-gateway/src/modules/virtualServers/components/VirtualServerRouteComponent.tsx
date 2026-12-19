import { useParams } from "@tanstack/react-router";
import { VirtualServerPage } from "./VirtualServerPage.tsx";
import type { ReactElement } from "react";

/**
 * `/mcp-gateway/virtual-servers/$virtualServerId`.
 * @returns The page of the virtual server the path names.
 */
export function VirtualServerRouteComponent(): ReactElement {
  const { virtualServerId = "" } = useParams({ strict: false });
  return <VirtualServerPage virtualServerId={virtualServerId} />;
}
