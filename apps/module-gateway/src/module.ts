import { PERMISSIONS, SLUG } from "@fundusstack/gateway-sdk/contracts";
import { serverTabs } from "@fundusstack/gateway-sdk/extension-points";
import {
  defineModule,
  definePlugin,
  type IIsEnabled,
  platformNavigationItems,
  platformRoutes,
  platformTours,
} from "@fundusstack/module-sdk";
import packageJson from "../package.json" with { type: "json" };

/** Enabled only for holders of `permission`; the service enforces it anyway. */
function holding(permission: string): IIsEnabled {
  return ({ permissions: granted }) => granted.has(permission);
}

/**
 * The console's module configuration, the only file the build exposes
 * (`./module`): enabled for holders of `gateway.use`, it offers the
 * extension point `serverTabs` and adds the console's pages below
 * `/gateway` and one navigation item per console area
 * (`console/consoleAreas.ts`), each hidden without the area's permission.
 * The build with the guided tour also offers it to the host.
 * It imports only the module SDK and the contracts package; the pages load
 * when the host asks for them.
 */
export default defineModule({
  slug: SLUG,
  version: packageJson.version,
  isEnabled: holding(PERMISSIONS.use),
  hasRecordingMarks: true,
  extensionPoints: [serverTabs],
  plugins: [
    definePlugin(platformRoutes, {
      load: () => import("./routes/consoleRoute.tsx").then((file) => file.consoleRoute),
    }),
    definePlugin(platformNavigationItems, {
      meta: { label: { en: "Overview", de: "Übersicht" }, icon: "layout-dashboard", path: "/" },
    }),
    definePlugin(platformNavigationItems, {
      meta: { label: { en: "Catalog", de: "Katalog" }, icon: "book-open", path: "/catalog" },
    }),
    definePlugin(platformNavigationItems, {
      meta: { label: { en: "My connections", de: "Meine Verbindungen" }, icon: "plug", path: "/connections" },
    }),
    definePlugin(platformNavigationItems, {
      isEnabled: holding(PERMISSIONS.manageServers),
      meta: { label: { en: "Servers", de: "Server" }, icon: "server", path: "/servers" },
    }),
    definePlugin(platformNavigationItems, {
      isEnabled: holding(PERMISSIONS.approveServers),
      meta: { label: { en: "Approvals", de: "Freigaben" }, icon: "inbox", path: "/approvals" },
    }),
    definePlugin(platformNavigationItems, {
      isEnabled: holding(PERMISSIONS.manageServers),
      meta: {
        label: { en: "Virtual servers", de: "Virtuelle Server" },
        icon: "layers",
        path: "/virtual-servers",
      },
    }),
    definePlugin(platformNavigationItems, {
      isEnabled: holding(PERMISSIONS.manageServers),
      meta: { label: { en: "Access", de: "Zugriff" }, icon: "shield-check", path: "/access" },
    }),
    definePlugin(platformNavigationItems, {
      isEnabled: holding(PERMISSIONS.useKillSwitch),
      meta: { label: { en: "Kill switches", de: "Notabschaltungen" }, icon: "zap", path: "/kill-switches" },
    }),
    definePlugin(platformNavigationItems, {
      isEnabled: holding(PERMISSIONS.readAudit),
      meta: { label: { en: "Audit", de: "Audit" }, icon: "scroll-text", path: "/audit" },
    }),
    definePlugin(platformNavigationItems, {
      isEnabled: holding(PERMISSIONS.manageSettings),
      meta: { label: { en: "Settings", de: "Einstellungen" }, icon: "settings", path: "/settings" },
    }),
    ...(globalThis.isTourOffered === true
      ? [
          definePlugin(platformTours, {
            meta: {
              title: { en: "Tour of the gateway", de: "Tour durch das Gateway" },
              description: {
                en: "Approve a server, stop a tool and find your own call in the audit log. About ten minutes.",
                de: "Einen Server freigeben, ein Tool stoppen und den eigenen Aufruf im Audit-Log finden. Etwa zehn Minuten.",
              },
              path: "/",
              action: "start-tour",
            },
          }),
        ]
      : []),
  ],
});
