import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/mcp-gateway/settings`: the page `SettingsPage`, loaded when it is first opened.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function settingsRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: consoleAreas.settings.path,
    component: lazyRouteComponent(
      () => import("../modules/settings/components/SettingsPage.tsx"),
      "SettingsPage",
    ),
    pendingComponent: RoutePending,
  });
}
