import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/access`: the page `AccessPage`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function accessRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: consoleAreas.access.path,
    component: lazyRouteComponent(() => import("../modules/access/components/AccessPage.tsx"), "AccessPage"),
    pendingComponent: RoutePending,
  });
}
