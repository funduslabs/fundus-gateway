import { NEVER_RECORDED_PAGE } from "@fundusstack/module-sdk";
import { type AnyRoute, createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { consoleAreas } from "../constants/consoleAreas.ts";

/**
 * `/gateway/servers/new`: the page `RegisterServerPage`, loaded when it is first opened
 * and never part of a recording of the screen: the URL of a server can hold a secret.
 * @param parentRoute The console's layout route (`consoleRoute`).
 * @returns The route of the page.
 */
export function registerServerRoute(parentRoute: AnyRoute): AnyRoute {
  return createRoute({
    getParentRoute: () => parentRoute,
    path: `${consoleAreas.servers.path}/new`,
    component: lazyRouteComponent(
      () => import("../modules/servers/components/RegisterServerPage.tsx"),
      "RegisterServerPage",
    ),
    pendingComponent: RoutePending,
    staticData: NEVER_RECORDED_PAGE,
  });
}
