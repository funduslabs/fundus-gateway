import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/kill-switches`: the page `KillSwitchesPage`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function killSwitchesRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: consoleAreas.killSwitches.path,
    component: lazyRouteComponent(
      () => import("../modules/killSwitches/components/KillSwitchesPage.tsx"),
      "KillSwitchesPage",
    ),
    pendingComponent: RoutePending,
  });
}
