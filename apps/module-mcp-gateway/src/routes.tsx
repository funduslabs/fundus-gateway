import type { ICreateModuleRoutes } from "@fundusstack/module-sdk";
import { createRoute, lazyRouteComponent, Outlet } from "@tanstack/react-router";
import { consoleAreas } from "./constants/consoleAreas.ts";
import { ConsoleI18nProvider, createConsoleTranslations } from "./providers/i18n.tsx";
import { RoutePending } from "./components/RoutePending.tsx";
import en from "./locales/en/translation.json";

/**
 * The pages of the console, the value of its `platformRoutes` plugin
 * (`module.ts`): one lazy page per console area below `/mcp-gateway`,
 * inside a layout without a path that gives them the console's texts in the
 * language of the user, English inline and German loaded when first used.
 * The host calls it once; pages and their data load when they are opened. A
 * feature adds its pages here (below its area's path), its area to
 * `consoleAreas` and its navigation item to `module.ts`.
 * @param parentRoute The route `/mcp-gateway` of the host.
 * @returns The layout with every page.
 */
export const routes: ICreateModuleRoutes = (parentRoute) => {
  const translations = createConsoleTranslations(en, () =>
    import("./locales/de/translation.json").then((file) => file.default),
  );
  const layout = createRoute({
    getParentRoute: () => parentRoute,
    id: "console",
    component: () => (
      <ConsoleI18nProvider translations={translations} fallback={<RoutePending />}>
        <Outlet />
      </ConsoleI18nProvider>
    ),
  });
  const page = (path: string, component: ReturnType<typeof lazyRouteComponent>) =>
    createRoute({ getParentRoute: () => layout, path, component, pendingComponent: RoutePending });
  return [
    layout.addChildren([
      page(
        consoleAreas.overview.path,
        lazyRouteComponent(() => import("./modules/overview/components/OverviewPage.tsx")),
      ),
      page(
        consoleAreas.catalog.path,
        lazyRouteComponent(() => import("./modules/catalog/components/CatalogPage.tsx")),
      ),
      page(
        `${consoleAreas.catalog.path}/$virtualServerId`,
        lazyRouteComponent(() => import("./modules/catalog/components/CatalogVirtualServerPage.tsx")),
      ),
      page(
        consoleAreas.connections.path,
        lazyRouteComponent(() => import("./modules/connections/components/ConnectionsPage.tsx")),
      ),
      page(
        consoleAreas.servers.path,
        lazyRouteComponent(() => import("./modules/servers/components/ServersPage.tsx")),
      ),
      page(
        `${consoleAreas.servers.path}/new`,
        lazyRouteComponent(() => import("./modules/servers/components/RegisterServerPage.tsx")),
      ),
      page(
        `${consoleAreas.servers.path}/$serverId`,
        lazyRouteComponent(() => import("./modules/servers/components/ServerPage.tsx")),
      ),
      page(
        consoleAreas.approvals.path,
        lazyRouteComponent(() => import("./modules/approvals/components/ApprovalsPage.tsx")),
      ),
      page(
        `${consoleAreas.approvals.path}/$approvalId`,
        lazyRouteComponent(() => import("./modules/approvals/components/ApprovalPage.tsx")),
      ),
      page(
        consoleAreas.virtualServers.path,
        lazyRouteComponent(() => import("./modules/virtualServers/components/VirtualServersPage.tsx")),
      ),
      page(
        `${consoleAreas.virtualServers.path}/new`,
        lazyRouteComponent(() => import("./modules/virtualServers/components/NewVirtualServerPage.tsx")),
      ),
      page(
        `${consoleAreas.virtualServers.path}/$virtualServerId`,
        lazyRouteComponent(() => import("./modules/virtualServers/components/VirtualServerPage.tsx")),
      ),
      page(
        `${consoleAreas.virtualServers.path}/$virtualServerId/edit`,
        lazyRouteComponent(() => import("./modules/virtualServers/components/EditVirtualServerPage.tsx")),
      ),
      page(
        consoleAreas.access.path,
        lazyRouteComponent(() => import("./modules/access/components/AccessPage.tsx")),
      ),
      page(
        `${consoleAreas.access.path}/servers/$serverId`,
        lazyRouteComponent(() => import("./modules/access/components/ServerAccessPage.tsx")),
      ),
      page(
        `${consoleAreas.access.path}/subjects/$subjectType/$subjectId`,
        lazyRouteComponent(() => import("./modules/access/components/SubjectAccessPage.tsx")),
      ),
      page(
        consoleAreas.killSwitches.path,
        lazyRouteComponent(() => import("./modules/killSwitches/components/KillSwitchesPage.tsx")),
      ),
      page(
        consoleAreas.audit.path,
        lazyRouteComponent(() => import("./modules/audit/components/AuditPage.tsx")),
      ),
      page(
        `${consoleAreas.audit.path}/reidentifications`,
        lazyRouteComponent(() => import("./modules/audit/components/ReidentificationsPage.tsx")),
      ),
      page(
        `${consoleAreas.audit.path}/reidentifications/$reidentificationId`,
        lazyRouteComponent(() => import("./modules/audit/components/ReidentificationPage.tsx")),
      ),
    ]),
  ];
};
