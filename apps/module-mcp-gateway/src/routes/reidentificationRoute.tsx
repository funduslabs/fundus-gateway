import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/audit/reidentifications/$reidentificationId`: the page `ReidentificationRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function reidentificationRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.audit.path}/reidentifications/$reidentificationId`,
    component: lazyRouteComponent(
      () => import("../modules/audit/components/ReidentificationRouteComponent.tsx"),
      "ReidentificationRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
