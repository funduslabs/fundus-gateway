import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/approvals`: the page `ApprovalsPage`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function approvalsRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: consoleAreas.approvals.path,
    component: lazyRouteComponent(
      () => import("../modules/approvals/components/ApprovalsPage.tsx"),
      "ApprovalsPage",
    ),
    pendingComponent: RoutePending,
  });
}
