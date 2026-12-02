# @funduslabs/module-mcp-gateway

The console of the MCP Gateway: the Module Federation remote
`fundus_mcp_gateway` that the platform host `module-platform` loads below
`/mcp-gateway` for users with `mcp_gateway.use`
([ADR G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §4;
[ADR G-0016](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0016-module-contract-and-manifest-schema.md)).
It has no login, layout, router root or token handling of its own: the host
provides them, and the module talks to the platform only through
`usePlatform()` of `@funduslabs/module-sdk`.

## How it is loaded

1. `pnpm build` builds the remote with the preset of `@funduslabs/build`
   (`rsbuild.config.ts`): name `fundus_mcp_gateway`, `./routes` exposed,
   `react`, `react-dom`, TanStack Router and Query, `@funduslabs/ui` and
   `@funduslabs/module-sdk` shared as strict singletons the host provides,
   public path `/_modules/mcp-gateway/<version>/`. `<version>` is the
   manifest's (`@funduslabs/mcp-gateway-contracts`).
2. `service-mcp-gateway` bundles `dist/` and serves it below
   `/module/<version>/` (one image, G-0011 §2.1); its build fails when the
   module is missing or was built for another version.
3. The platform reads the manifest, serves the files to browsers below
   `/_modules/mcp-gateway/<version>/` and gives the host the module entry
   and the navigation, filtered by the user's permissions. The host loads
   `./routes` only for users who may use the gateway.

## Layout

| Path                | Contents                                                                         |
| ------------------- | -------------------------------------------------------------------------------- |
| `src/routes.tsx`    | `./routes`: `defineRoutes`, one lazy page per area, the English and German texts |
| `src/console/`      | Areas, the page frame, the gateway client scope, realtime refresh                |
| `src/pages/<area>/` | One page per area, with its stories                                              |
| `src/locales/`      | `en.json`, `de.json`: the i18n namespace `mcp-gateway`                           |
| `src/testing/`      | The test platform, `openConsole` and a fake gateway for tests and stories        |
| `.storybook/`       | Storybook: every story renders inside the test platform                          |

## The areas

| Area            | Path                           | Permission (hides only)       |
| --------------- | ------------------------------ | ----------------------------- |
| Overview        | `/mcp-gateway`                 |                               |
| Catalog         | `/mcp-gateway/catalog`         |                               |
| My connections  | `/mcp-gateway/connections`     |                               |
| Servers         | `/mcp-gateway/servers`         | `mcp_gateway.manage_servers`  |
| Approvals       | `/mcp-gateway/approvals`       | `mcp_gateway.approve_servers` |
| Virtual servers | `/mcp-gateway/virtual-servers` | `mcp_gateway.manage_servers`  |
| Access          | `/mcp-gateway/access`          | `mcp_gateway.manage_servers`  |
| Audit           | `/mcp-gateway/audit`           | `mcp_gateway.read_audit`      |

The sidebar entries are the manifest's `navigation` in
`@funduslabs/mcp-gateway-contracts` (the host draws them before it loads the
remote); `src/console/consoleAreas.ts` lists the same ids, paths and
permissions, and a test keeps both equal. Without an area's permission its
page says so instead of showing content. Permissions only hide: the service
enforces every one.

## Servers and approvals

`src/pages/servers/` manages the servers on `/v1/servers` (ADR 0008, 0009,
0013, 0019): the list (status, owner, tools, last discovery; filters by
status, "only mine" and a search), registration from a catalog template
(`/v1/templates`, with its URL variables) or with the details given
directly (MCP URL, prefix, owner, credential mode), sent with an
`Idempotency-Key`, and a server page. The page says where the server stands
and the next step, and who takes it: configure the credential, connect an
account, wait for or give the approval, review changed definitions, or
build a virtual server. Its tabs show the overview, the tools with their
pinned and listed definition hashes and schemas, the credential
configuration (mode and secret reference, never a value; administrators
set or remove the reference), the virtual servers using it and its
approval history. Approvers block and unblock it with a reason, kept as
`statusReason`.

`src/pages/approvals/` is the inbox of `/v1/approvals` for approvers:
pending requests first, with what, who asked, why and when, and warnings
such as a shared credential. A request's page shows what is approved
exactly as it was when it was opened: a server's URL, credential mode and
tool definitions, or the line diff of a changed or new tool definition,
member by member (descriptions first), with removed and added lines named
in words. Approve takes an optional reason, reject a required one, as the
request's policy says; a requester whom the policy keeps from deciding is
told who decides.

Buttons follow the session's permissions (`approve_servers` for
decisions and block, `manage_servers` for registration and credentials)
and what the answer allows (only an approved server can be blocked, only
a pending request decided); the service decides every request, and each
refusal names the next step. The server page does not render fills of
its slot `mcp-gateway.server_detail.tabs` yet: `@funduslabs/module-sdk`
0.2 offers no slot rendering to remotes.

## Virtual servers

`src/pages/virtualServers/` builds virtual servers on `/v1/virtual-servers`
(ADR 0012): the list (name, tools, servers, last change; a search over
name, URL name and description), a form to create and edit (name, URL name
proposed from the name and fixed once created, description, tools of
approved servers grouped by server with a search) that shows the names
clients see and refuses colliding ones before saving, and a detail page
with the MCP URL `https://<tenant-host>/api/mcp-gateway/mcp/<slug>`, the
tools with the status of their servers (a tool of a blocked, rejected or
removed server is unavailable), a link to the permissions and deletion
after a confirmation. Changes are sent with the `ETag` they were read
with, so another person's change is not overwritten (`412`). The list shows
the last change; the last call follows once the audit log records calls.

## Adding a page

1. A component in `src/pages/<area>/`, inside `ConsolePage` (heading,
   permission, gateway client) and built from `@funduslabs/ui` components
   only: a remote ships no CSS of its own and changes nothing outside its
   outlet (G-0016 §4).
2. A route in `src/routes.tsx` with `lazyRouteComponent(() => import(…))`;
   a new area also goes into `consoleAreas` and the manifest's navigation.
3. Every text in `src/locales/en.json` and `de.json` (a test compares the
   keys).
4. Data only through the hooks of `@funduslabs/mcp-gateway-sdk/react`;
   `ConsolePage` gives them a client on `usePlatform().fetch`, so the
   module never sees a token. Loaders use `context.platform` and
   `context.queryClient`. Every `mcp_gateway.*` event refetches the
   gateway's queries (`useGatewayEvents`); events are never read as data.
5. Stories next to the page; parameters `platform` set permissions,
   language and `fetch` (`gatewayFetch()` answers `/v1/me` like the
   gateway, `fakeGateway()` also servers, tools, credentials, templates,
   approvals and virtual servers, with the service's rules, and
   `changeDefinition` stands in for the definition check). Stories render
   inside a router, so links work.
6. A changeset for `@funduslabs/mcp-gateway-contracts` (at least a
   patch): the module is served under the manifest's version, and files
   below one version never change (ADR G-0016 §3.2).

## Shared singletons

The remote requires `^` the version of each shared singleton it is built
with, so it is built with the versions the oldest platform in
`requiredPlatformVersion` provides (`src/sharedSingletons.test.ts` lists
them; Renovate does not automerge them). Raising one goes together with
raising `requiredPlatformVersion` to the platform minor that provides it.

## Development

```bash
pnpm build             # dist/ with mf-manifest.json
pnpm test              # Vitest: routes in a router as the host mounts them, every story with axe
pnpm storybook         # http://localhost:6007
pnpm dev               # the remote on http://localhost:3001
```

With `pnpm dev`, start the host of `fundusstack` with
`FUNDUS_DEV_REMOTES=mcp-gateway=http://localhost:3001` (see
`apps/module-platform` there); the dev server has no hot reload, so reload
the page after a change. Axe checks every story for WCAG 2.2 AA in jsdom,
except colour contrast, which the Storybook a11y panel checks in a browser.
