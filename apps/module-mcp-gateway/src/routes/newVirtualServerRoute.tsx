import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/virtual-servers/new`: the page `NewVirtualServerPage`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function newVirtualServerRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.virtualServers.path}/new`,
    component: lazyRouteComponent(
      () => import("../modules/virtualServers/components/NewVirtualServerPage.tsx"),
      "NewVirtualServerPage",
    ),
    pendingComponent: RoutePending,
  });
}
