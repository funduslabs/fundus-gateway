import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/approvals/$approvalId`: the page `ApprovalRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function approvalRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.approvals.path}/$approvalId`,
    component: lazyRouteComponent(
      () => import("../modules/approvals/components/ApprovalRouteComponent.tsx"),
      "ApprovalRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
