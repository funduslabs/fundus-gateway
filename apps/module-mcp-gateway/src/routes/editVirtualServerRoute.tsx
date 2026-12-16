import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/virtual-servers/$virtualServerId/edit`: the page `EditVirtualServerRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function editVirtualServerRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.virtualServers.path}/$virtualServerId/edit`,
    component: lazyRouteComponent(
      () => import("../modules/virtualServers/components/EditVirtualServerRouteComponent.tsx"),
      "EditVirtualServerRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
