import { defineRoutes } from "@funduslabs/module-sdk";
import { createRoute, lazyRouteComponent } from "@tanstack/react-router";
import { consoleAreas } from "./console/consoleAreas.ts";
import { CurrentPermissionNames } from "./console/CurrentPermissionNames.tsx";
import { RoutePending } from "./console/RoutePending.tsx";
import en from "./locales/en.json";

/**
 * `./routes` of the remote `fundus_mcp_gateway`: one lazy
 * page per console area below `/mcp-gateway`, inside a layout without a path
 * that gives them the permissions by their current names (`CurrentPermissionNames`), the English texts inline and
 * the German ones loaded lazily. Importing it has no side effects; pages
 * and their data load when they are opened. A feature adds its pages here
 * (below its area's path), its area to `consoleAreas` and its entry to the
 * manifest's navigation.
 */
export default defineRoutes(
  (parentRoute) => {
    const layout = createRoute({
      getParentRoute: () => parentRoute,
      id: "current-permission-names",
      component: CurrentPermissionNames,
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
  },
  { translations: { en, de: () => import("./locales/de.json") } },
);
