import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/virtual-servers/$virtualServerId`: the page `VirtualServerRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function virtualServerRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.virtualServers.path}/$virtualServerId`,
    component: lazyRouteComponent(
      () => import("../modules/virtualServers/components/VirtualServerRouteComponent.tsx"),
      "VirtualServerRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
