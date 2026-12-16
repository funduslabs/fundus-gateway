import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/catalog/$virtualServerId`: the page `CatalogVirtualServerRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function catalogVirtualServerRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.catalog.path}/$virtualServerId`,
    component: lazyRouteComponent(
      () => import("../modules/catalog/components/CatalogVirtualServerRouteComponent.tsx"),
      "CatalogVirtualServerRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
