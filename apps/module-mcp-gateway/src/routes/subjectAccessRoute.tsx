import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/access/subjects/$subjectType/$subjectId`: the page `SubjectAccessRouteComponent`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function subjectAccessRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.access.path}/subjects/$subjectType/$subjectId`,
    component: lazyRouteComponent(
      () => import("../modules/access/components/SubjectAccessRouteComponent.tsx"),
      "SubjectAccessRouteComponent",
    ),
    pendingComponent: RoutePending,
  });
}
