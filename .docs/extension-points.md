# Extension points, plugins and events of the console

The console of the Gateway (`apps/module-gateway`) is a module of the Fundus platform. It
exposes one module configuration (`./module`, the result of `defineModule` of
`@fundusstack/module-sdk`), which the platform host loads for every user of the tenant. The
configuration is enabled for holders of `gateway.use`; everything it adds is a plugin of an
extension point. This page lists what the console offers other modules, what it adds to the host and
which events it receives.

## Offered: `gateway.server.tabs`

Tabs on the page of an MCP server (`/gateway/servers/<id>`), after the gateway's own tabs. Any
module of the tenant may add one, for example the costs of a server.

| Field       | Value                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------- |
| Export      | `serverTabs` of `@fundusstack/gateway-contracts/extension-points`                                  |
| Id, version | `gateway.server.tabs`, `1`                                                                         |
| Kind        | `component`, any number of plugins (`isMultiple`)                                                  |
| `meta`      | `{ label: { en, de } }` (`IServerTabMeta`): the label of the tab in every language of the platform |
| Props       | `{ serverId }` (`IServerTabsProps`): the id of the server the page shows, of the current tenant    |
| Order       | The gateway's tabs, then the plugins by `order`, then by the order of their modules                |

```ts
import { serverTabs } from "@fundusstack/gateway-contracts/extension-points";
import { definePlugin } from "@fundusstack/module-sdk";

definePlugin(serverTabs, {
  meta: { label: { en: "Costs", de: "Kosten" } },
  isEnabled: ({ permissions }) => permissions.has("x-costs.view"),
  load: () => import("./components/CostsTab.tsx").then((file) => file.CostsTab),
});
```

- The page shows a plugin's tab only while the plugin and its module are enabled for the user; it
  renders the component lazily, in the error boundary and the platform context of its own module.
  Without a plugin the page shows only the gateway's tabs.
- A tab gets only the server's id. It reads what it needs through its own service or the gateway's
  API, under the user's own permissions: a person who may not read the server gets `404` there too.
- The entry `/extension-points` needs `@fundusstack/module-sdk` 0.9 or a later 0.x as a peer
  dependency, which every module has; the root entry of the contracts package does not.
- A breaking change of `meta` or the props raises `version`; a plugin of another version is ignored.

## Plugins of the console

| Extension point of the host                             | Plugins                                                                                             |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `platform.routes` (`platformRoutes`)                    | One: the console's pages below `/gateway`, loaded when the host mounts them (`src/routes/`)         |
| `platform.navigation.items` (`platformNavigationItems`) | One per area of the console, in this order, each shown only with its permission (below)             |
| `platform.tours` (`platformTours`)                      | One where the guided tour is switched on (`tour.enabled` of the chart): the host offers it in demos |

| Navigation item | Path                       | Shown with                |
| --------------- | -------------------------- | ------------------------- |
| Overview        | `/gateway`                 | `gateway.use`             |
| Catalog         | `/gateway/catalog`         | `gateway.use`             |
| My connections  | `/gateway/connections`     | `gateway.use`             |
| Servers         | `/gateway/servers`         | `gateway.manage_servers`  |
| Approvals       | `/gateway/approvals`       | `gateway.approve_servers` |
| Virtual servers | `/gateway/virtual-servers` | `gateway.manage_servers`  |
| Access          | `/gateway/access`          | `gateway.manage_servers`  |
| Kill switches   | `/gateway/kill-switches`   | `gateway.use_kill_switch` |
| Audit           | `/gateway/audit`           | `gateway.read_audit`      |
| Settings        | `/gateway/settings`        | `gateway.manage_settings` |

Permissions only hide: the service enforces every one. The host runs `isEnabled` again when the
user's permissions change, so the navigation follows without a reload.

The console has no plugin for another module's extension point, no command and no home widget, and
it publishes no browser event.

## Events the console receives

The console receives the gateway's server events while one of its pages is open, through
`useEvent(serverEvent(type))`: one listener per type of `eventTypes` of the contracts package. An
event only makes the open page read the gateway's API again (several events within half a second
once); it is never read as data, and the realtime channel may lose events.
