import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/connections`: the page `ConnectionsRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function connectionsRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: consoleAreas.connections.path,
    component: lazyRouteComponent(
      () => import("../modules/connections/components/ConnectionsRouteComponent.tsx"),
      "ConnectionsRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
