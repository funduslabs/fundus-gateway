import type { ICreateModuleRoutes } from "@fundusstack/module-sdk";
import { createRoute, Outlet } from "@tanstack/react-router";
import { RoutePending } from "../components/RoutePending.tsx";
import { Tour } from "../modules/tour/components/Tour.tsx";
import en from "../locales/en/translation.json";
import { ConsoleI18nProvider } from "../providers/ConsoleI18nProvider.tsx";
import { createConsoleTranslations } from "../services/createConsoleTranslations.ts";
import { overviewRoute } from "./overviewRoute.tsx";
import { catalogRoute } from "./catalogRoute.tsx";
import { catalogVirtualServerRoute } from "./catalogVirtualServerRoute.tsx";
import { connectionsRoute } from "./connectionsRoute.tsx";
import { serversRoute } from "./serversRoute.tsx";
import { registerServerRoute } from "./registerServerRoute.tsx";
import { serverRoute } from "./serverRoute.tsx";
import { approvalsRoute } from "./approvalsRoute.tsx";
import { approvalRoute } from "./approvalRoute.tsx";
import { virtualServersRoute } from "./virtualServersRoute.tsx";
import { newVirtualServerRoute } from "./newVirtualServerRoute.tsx";
import { virtualServerRoute } from "./virtualServerRoute.tsx";
import { editVirtualServerRoute } from "./editVirtualServerRoute.tsx";
import { accessRoute } from "./accessRoute.tsx";
import { serverAccessRoute } from "./serverAccessRoute.tsx";
import { subjectAccessRoute } from "./subjectAccessRoute.tsx";
import { killSwitchesRoute } from "./killSwitchesRoute.tsx";
import { auditRoute } from "./auditRoute.tsx";
import { reidentificationsRoute } from "./reidentificationsRoute.tsx";
import { reidentificationRoute } from "./reidentificationRoute.tsx";
import { settingsRoute } from "./settingsRoute.tsx";

/**
 * The pages of the console, the value of its `platformRoutes` plugin
 * (`module.ts`): a layout without a path that gives the pages the console's
 * texts in the language of the user, English inline and German loaded when
 * first used, and the guided tour where it is offered, with one lazy page per route of this folder below
 * `/mcp-gateway`. The host calls it once; pages and their data load when
 * they are opened. A feature adds a route file here for each of its pages
 * (below its area's path), its area to `consoleAreas` and its navigation
 * item to `module.ts`.
 * @param parentRoute The route `/mcp-gateway` of the host.
 * @returns The layout with every page.
 */
export const consoleRoute: ICreateModuleRoutes = (parentRoute) => {
  const translations = createConsoleTranslations(en, () =>
    import("../locales/de/translation.json").then((file) => file.default),
  );
  const route = createRoute({
    getParentRoute: () => parentRoute,
    id: "console",
    component: () => (
      <ConsoleI18nProvider translations={translations} fallback={<RoutePending />}>
        {globalThis.isTourOffered === true ? <Tour /> : null}
        <Outlet />
      </ConsoleI18nProvider>
    ),
  });
  return [
    route.addChildren([
      overviewRoute(route),
      catalogRoute(route),
      catalogVirtualServerRoute(route),
      connectionsRoute(route),
      serversRoute(route),
      registerServerRoute(route),
      serverRoute(route),
      approvalsRoute(route),
      approvalRoute(route),
      virtualServersRoute(route),
      newVirtualServerRoute(route),
      virtualServerRoute(route),
      editVirtualServerRoute(route),
      accessRoute(route),
      serverAccessRoute(route),
      subjectAccessRoute(route),
      killSwitchesRoute(route),
      auditRoute(route),
      reidentificationsRoute(route),
      reidentificationRoute(route),
      settingsRoute(route),
    ]),
  ];
};
