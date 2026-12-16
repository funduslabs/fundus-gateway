import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/virtual-servers`: the page `VirtualServersPage`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function virtualServersRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: consoleAreas.virtualServers.path,
    component: lazyRouteComponent(
      () => import("../modules/virtualServers/components/VirtualServersPage.tsx"),
      "VirtualServersPage",
    ),
    pendingComponent: RoutePending,
  });
}
