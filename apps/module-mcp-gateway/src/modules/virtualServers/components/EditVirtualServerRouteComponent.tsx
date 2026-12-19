import { useParams } from "@tanstack/react-router";
import { EditVirtualServerPage } from "./EditVirtualServerPage.tsx";
import type { ReactElement } from "react";

/**
 * `/mcp-gateway/virtual-servers/$virtualServerId/edit`.
 * @returns The edit page of the virtual server the path names.
 */
export function EditVirtualServerRouteComponent(): ReactElement {
  const { virtualServerId = "" } = useParams({ strict: false });
  return <EditVirtualServerPage virtualServerId={virtualServerId} />;
}
