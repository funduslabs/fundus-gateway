import { useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { CatalogVirtualServerPage } from "./CatalogVirtualServerPage.tsx";

/**
 * `/mcp-gateway/catalog/$virtualServerId`.
 * @returns The page of the virtual server in the path.
 */
export function CatalogVirtualServerRouteComponent(): ReactElement {
  const { virtualServerId = "" } = useParams({ strict: false });
  return <CatalogVirtualServerPage virtualServerId={virtualServerId} />;
}
