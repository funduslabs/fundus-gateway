import type { ICreateModuleRoutes } from "@fundusstack/module-sdk";
import { createRoute, lazyRouteComponent, Outlet } from "@tanstack/react-router";
import { consoleAreas } from "./console/consoleAreas.ts";
import { ConsoleI18nProvider, createConsoleTranslations } from "./console/i18n.tsx";
import { RoutePending } from "./console/RoutePending.tsx";
import en from "./locales/en.json";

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
    import("./locales/de.json").then((file) => file.default),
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
        lazyRouteComponent(() => import("./pages/overview/OverviewPage.tsx")),
      ),
      page(
        consoleAreas.catalog.path,
        lazyRouteComponent(() => import("./pages/catalog/CatalogPage.tsx")),
      ),
      page(
        `${consoleAreas.catalog.path}/$virtualServerId`,
        lazyRouteComponent(() => import("./pages/catalog/CatalogVirtualServerPage.tsx")),
      ),
      page(
        consoleAreas.connections.path,
        lazyRouteComponent(() => import("./pages/connections/ConnectionsPage.tsx")),
      ),
      page(
        consoleAreas.servers.path,
        lazyRouteComponent(() => import("./pages/servers/ServersPage.tsx")),
      ),
      page(
        `${consoleAreas.servers.path}/new`,
        lazyRouteComponent(() => import("./pages/servers/RegisterServerPage.tsx")),
      ),
      page(
        `${consoleAreas.servers.path}/$serverId`,
        lazyRouteComponent(() => import("./pages/servers/ServerPage.tsx")),
      ),
      page(
        consoleAreas.approvals.path,
        lazyRouteComponent(() => import("./pages/approvals/ApprovalsPage.tsx")),
      ),
      page(
        `${consoleAreas.approvals.path}/$approvalId`,
        lazyRouteComponent(() => import("./pages/approvals/ApprovalPage.tsx")),
      ),
      page(
        consoleAreas.virtualServers.path,
        lazyRouteComponent(() => import("./pages/virtualServers/VirtualServersPage.tsx")),
      ),
      page(
        `${consoleAreas.virtualServers.path}/new`,
        lazyRouteComponent(() => import("./pages/virtualServers/NewVirtualServerPage.tsx")),
      ),
      page(
        `${consoleAreas.virtualServers.path}/$virtualServerId`,
        lazyRouteComponent(() => import("./pages/virtualServers/VirtualServerPage.tsx")),
      ),
      page(
        `${consoleAreas.virtualServers.path}/$virtualServerId/edit`,
        lazyRouteComponent(() => import("./pages/virtualServers/EditVirtualServerPage.tsx")),
      ),
      page(
        consoleAreas.access.path,
        lazyRouteComponent(() => import("./pages/access/AccessPage.tsx")),
      ),
      page(
        `${consoleAreas.access.path}/servers/$serverId`,
        lazyRouteComponent(() => import("./pages/access/ServerAccessPage.tsx")),
      ),
      page(
        `${consoleAreas.access.path}/subjects/$subjectType/$subjectId`,
        lazyRouteComponent(() => import("./pages/access/SubjectAccessPage.tsx")),
      ),
      page(
        consoleAreas.killSwitches.path,
        lazyRouteComponent(() => import("./pages/killSwitches/KillSwitchesPage.tsx")),
      ),
      page(
        consoleAreas.audit.path,
        lazyRouteComponent(() => import("./pages/audit/AuditPage.tsx")),
      ),
      page(
        `${consoleAreas.audit.path}/reidentifications`,
        lazyRouteComponent(() => import("./pages/audit/ReidentificationsPage.tsx")),
      ),
      page(
        `${consoleAreas.audit.path}/reidentifications/$reidentificationId`,
        lazyRouteComponent(() => import("./pages/audit/ReidentificationPage.tsx")),
      ),
    ]),
  ];
};
