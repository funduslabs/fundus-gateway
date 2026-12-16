import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/audit`: the page `AuditPage`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function auditRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: consoleAreas.audit.path,
    component: lazyRouteComponent(() => import("../modules/audit/components/AuditPage.tsx"), "AuditPage"),
    pendingComponent: RoutePending,
  });
}
