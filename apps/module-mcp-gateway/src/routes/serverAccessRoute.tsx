import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/access/servers/$serverId`: the page `ServerAccessRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function serverAccessRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.access.path}/servers/$serverId`,
    component: lazyRouteComponent(
      () => import("../modules/access/components/ServerAccessRouteComponent.tsx"),
      "ServerAccessRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
