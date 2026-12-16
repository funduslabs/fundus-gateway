import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/audit/reidentifications`: the page `ReidentificationsPage`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function reidentificationsRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.audit.path}/reidentifications`,
    component: lazyRouteComponent(
      () => import("../modules/audit/components/ReidentificationsPage.tsx"),
      "ReidentificationsPage",
    ),
    pendingComponent: RoutePending,
  });
}
