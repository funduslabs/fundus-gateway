import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/servers/$serverId`: the page `ServerRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function serverRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.servers.path}/$serverId`,
    component: lazyRouteComponent(
      () => import("../modules/servers/components/ServerRouteComponent.tsx"),
      "ServerRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
