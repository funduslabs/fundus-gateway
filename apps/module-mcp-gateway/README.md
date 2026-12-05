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

| Path                     | Contents                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `src/routes.tsx`         | `./routes`: `defineRoutes`, one lazy page per area, the English and German texts            |
| `src/routes.stories.tsx` | A story per route: `./routes` mounted as the host mounts it, at the route's path            |
| `src/console/`           | Areas, the page frame, the gateway and platform client scope, realtime refresh              |
| `src/pages/<area>/`      | One page per area, with its stories                                                         |
| `src/locales/`           | `en.json`, `de.json`: the i18n namespace `mcp-gateway`                                      |
| `src/testing/`           | The test platform, `openConsole`, a fake gateway and its MSW handlers for tests and stories |
| `.storybook/`            | Storybook (`@funduslabs/storybook`): the API of every story mocked with MSW                 |

## The areas

| Area            | Path                           | Permission (hides only)             |
| --------------- | ------------------------------ | ----------------------------------- |
| Overview        | `/mcp-gateway`                 | per card, see [Overview](#overview) |
| Catalog         | `/mcp-gateway/catalog`         |                                     |
| My connections  | `/mcp-gateway/connections`     |                                     |
| Servers         | `/mcp-gateway/servers`         | `mcp_gateway.manage_servers`        |
| Approvals       | `/mcp-gateway/approvals`       | `mcp_gateway.approve_servers`       |
| Virtual servers | `/mcp-gateway/virtual-servers` | `mcp_gateway.manage_servers`        |
| Access          | `/mcp-gateway/access`          | `mcp_gateway.manage_servers`        |
| Kill switches   | `/mcp-gateway/kill-switches`   | `mcp_gateway.use_kill_switch`       |
| Audit           | `/mcp-gateway/audit`           | `mcp_gateway.read_audit`            |

The sidebar entries are the manifest's `navigation` in
`@funduslabs/mcp-gateway-contracts` (the host draws them before it loads the
remote); `src/console/consoleAreas.ts` lists the same ids, paths and
permissions, and a test keeps both equal. Without an area's permission its
page says so instead of showing content. Permissions only hide: the service
enforces every one.

## Overview

`src/pages/overview/` is the start page: it answers questions instead of
offering menus, one card per question, each linking to its filtered detail
view (ADR 0031):

| Question                            | Answer (operation)                                                              | Card shown with                                            | Links to                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------- |
| What was blocked?                   | denials per reason, server and tool (`GET /v1/overview/denials`)                | `read_audit`                                               | the audit explorer, `decision=denied`, per server or tool                     |
| Which clients access which systems? | calls per virtual server and server (`GET /v1/overview/usage`)                  | `read_audit`                                               | the audit explorer, per virtual server or server                              |
| What is waiting for me?             | approvals and others' re-identifications to decide (`GET /v1/overview/pending`) | `approve_servers`, or `reidentify_audit` with `read_audit` | the approvals and re-identification inboxes                                   |
| What would enforcement block?       | would-be denials per tool (`GET /v1/would-be-denials`)                          | `read_audit`                                               | the audit explorer, `decision=observed`, per tool                             |
| Is anything stopped?                | kill switches in effect and blocked servers (`GET /v1/overview/stopped`)        | `use_kill_switch`, `manage_servers` or `approve_servers`   | the kill switches, `servers?status=blocked`, a blocked server; "Stop…" itself |

The audit log's answers count a period of the last 24 hours, 7 days (the
default) or 30 days (`period` in the URL); a link into the audit explorer
carries the answer's exact range and filter, so the list holds the calls the
card counted. Callers are counted by pseudonym and never named; a server,
tool or virtual server the viewer may not read shows its id. Usage is per
virtual server, the endpoint a client is set up with, not per MCP client: a
client with a single user would name that person (ADR 0031 §3). A part the
gateway answers with `null` the viewer may not decide or read, and it is
left out rather than shown as zero, and so is a part the viewer's current
permissions do not cover, whatever a cached answer holds. The period ends
when it is chosen; "Count up to now" moves it to now. The would-be denials
name tools and servers only to who may read servers, as the overview's
own answers do (ADR 0031 §1). Reasons of kill switches and blocks and
stopped people stay in the lists. Without any of these permissions the page
shows the way to the catalog.

## Catalog and My connections

`src/pages/catalog/` is where business users start (ADR 0014, 0021, 0025),
with `mcp_gateway.use` only. `/catalog` lists the virtual servers by name
with a search over their names, descriptions and tools, showing only the
tools the person can use now (`filter[usable]=true`); a switch shows the
others too, each with why not (no access, stopped, awaiting approval,
server unreachable) and the next step. `/catalog/<id>` shows one virtual
server: "Connect your account" for every server whose tools need the
person's own account at the target system and that is not connected yet;
the client setup (`/v1/catalog/virtual-servers/{id}/client-setup`): the MCP
URL and, per client (Claude, Cursor, VS Code, others), the install link,
command and configuration file, each copyable, with one sentence on
sign-in; and the tools with their descriptions in the console's language
and whether the person can use each.

`src/pages/connections/` lists the person's connections with status and
last use, revokes one after a confirmation, connects a broken one again,
and is where the gateway returns the browser after a connection
(`?connected=` or `?error=`) and where a refused MCP call links
(`?server=`). The person's own audit records are not shown: ADR 0003 §4
gives no self-view.

## Servers and approvals

`src/pages/servers/` manages the servers on `/v1/servers` (ADR 0008, 0009,
0013, 0019): the list (status, owner, tools, last discovery; filters by
status, kept in the URL's `status` so the overview can link to the blocked
servers, "only mine" and a search), registration from a catalog template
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
removed server is unavailable), who has access to its tools and deletion
after a confirmation. Changes are sent with the `ETag` they were read
with, so another person's change is not overwritten (`412`). The list shows
the last change; the last call follows once the audit log records calls.
Its "Who has access" lists the grants on its tools and on their servers'
tools, each linked to its server's access.

## Access, observe mode and kill switches

`src/pages/access/` decides who may call which tool (ADR 0001, 0011, 0023,
0026). `/access` lists the approved and blocked servers with whether their
permissions are enforced or observed and what stops them, looks up a
person or team, and says what enforcement would have blocked in the last
seven days ("would have blocked 37 calls of 5 people on 2 tools"). It opens
to anyone holding `manage_servers`, `approve_servers`, `read_audit` or
`use_kill_switch` and shows each part only to those who may use it.

- `/access/servers/<id>`: the grants on the server and its tools, with
  grant (a user, a team with or without its subteams, or a service
  account; the whole server's tools, prompts, resources or sampling, or
  one tool) and revoke; the catalog template's recommended permissions,
  applied to a team or user; the observe-mode switch (`approve_servers`,
  after a confirmation saying what changes) with the would-be denials per
  tool, each linking to its audit records; and the kill switch of the
  server and of each tool.
- `/access/subjects/<type>/<id>`: "what may this person or team do?". For
  a user or service account every approved tool with the gateway's
  decision for a call now (`/v1/tools/{id}/permission-check`) explained in
  one sentence ("Blocked by kill switch: …", "No permission", observed),
  and the grants they hold directly; a person is stopped and released here.

`src/pages/killSwitches/` is the global stop (`/kill-switches`,
`use_kill_switch`): stop a server, a tool or a person with a required
reason, what is stopped now with lift (a required reason too), and the
latest lifted ones. The server page offers the same kill switch, observe
mode for approvers and a link to who has access.

People, teams and service accounts are picked from the platform's
directory through `@funduslabs/platform-sdk/react` when the session holds
`platform.view_directory`, and shown by name; without it the console asks
for the id, which the gateway checks against the organisation, and shows
kind and id.

## Audit

`src/pages/audit/` is the audit explorer on `/v1/audit-records` (ADR 0030)
for holders of `mcp_gateway.read_audit`: the calls of a time range (the
last hour, day, 7 or 30 days, or a custom range), newest first, filtered by
decision, virtual server, server, tool and caller. A preset range ends when
it was chosen, so the list and an export hold what its label names; "Show
newer calls" moves it to now. The filters live in the
URL's search parameters (`range`, `from`, `to`, `decision`,
`virtualServer`, `server`, `tool`, `principal`, `record`), so a filtered
view can be linked, as the would-be denials of the access screens do.
There is no filter by MCP client: the API keeps the client out, since a
client with a single user names that user (ADR 0030 §2).

People are named by pseudonym (`psn_…`) everywhere, never by name or
user id; service accounts keep their name. A call's details open in a
panel beside the list (`record`): "why was this blocked?" (the rule that
applied and the next step, in the console's own words per rule, with a link
for whoever may take it: access, approvals, kill switches or the server),
what was called through which virtual server, the permission checked, the
outcome and the duration, with buttons that narrow the list to calls like
it (its virtual server, server or tool): someone who only reads the audit
log cannot list servers to pick from. Closing the panel gives the focus
back to the call's link. "Export JSON" and "Export OCSF" download the
filtered range as JSON lines (`audit-records-<from>.jsonl`, `.ocsf.jsonl`);
the gateway records every export as an event.

Re-identification (ADR 0003 §3, ADR 0027) needs `read_audit` and
`reidentify_audit`. A person asks from a call's details or from a list
filtered by a pseudonym (citing the calls of it shown, at most 100), with a
reason of 20 to 2,000 characters. `/mcp-gateway/audit/reidentifications`
is the inbox: open requests first, with what the session is to do. A
request's page shows the pseudonym, who asked and why, the cited calls and
the deadline; a second person approves or rejects it with a comment (the
requester is told someone else decides); the requester reveals an approved
request once, after a confirmation. The identity (name, user id and the
client of each cited call) is shown only in that page, under a marking that
the view is re-identified and recorded. The texts say that a pseudonym
stands for one person in all of its calls, so the identity covers them all
(ADR 0003 §3.1). The identity is never cached: the reveal is called
directly, not as a TanStack mutation, its answer lives in component state
keyed by tenant, session and request, and only the request (without the
identity) goes into the query cache; opened again, the request says it was
revealed.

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
   language and the initial path, `mockApi.handlers` the API through MSW,
   as named lists a story replaces by name (`{ gateway: gatewayHandlers() }`).
   `gatewayHandlers(fixtures)` answers like `fakeGateway(fixtures)`:
   servers, tools, credentials, templates, approvals, virtual servers,
   grants and permission checks, kill switches, would-be denials, the
   audit log and the platform's directory, with the service's rules;
   `unavailableGatewayHandlers()` answers `503`. Tests pass
   `fakeGateway()` as `fetch` where they need `changeDefinition` or
   `actAs`. Stories render inside a router, so links work. A new route
   also gets a story in `src/routes.stories.tsx` (`parameters.route`:
   path, permissions, language); a test fails for a route without one.
6. A changeset for `@funduslabs/mcp-gateway-contracts` (at least a
   patch): the module is served under the manifest's version, and files
   below one version never change (ADR G-0016 §3.2).

## Shared singletons

The remote requires `^` the version of each shared singleton it is built
with, so it is built with the versions the oldest platform in
`requiredPlatformVersion` provides (`src/sharedSingletons.test.ts` lists
them; Renovate does not automerge them). Raising one goes together with
raising `requiredPlatformVersion` to the platform minor that provides it.

One exception: `fundus-platform` 0.2.2 shares `@funduslabs/module-sdk`
0.3.0, while 0.2.0 and 0.2.1 share 0.2.x, and no `^` range admits both.
The console is built with 0.3.0, so its pages need platform 0.2.2 or a later
0.2.x; on 0.2.0 and 0.2.1 the platform reports the console as unavailable,
while the API and the MCP endpoint keep working. The manifest names a minor
only, so `requiredPlatformVersion` stays `^0.2`.

## Development

```bash
pnpm build             # dist/ with mf-manifest.json
pnpm test              # Vitest: routes in a router as the host mounts them, every story with axe
pnpm storybook         # http://localhost:6007, every page and route with its API mocked by MSW
pnpm build-storybook   # storybook-static/ with MSW's worker, for end-to-end tests
pnpm dev               # the remote on http://localhost:3001
```

Storybook needs neither the host, the service nor a sign-in: each story's
handlers (`parameters.mockApi.handlers`) answer its requests, in the
browser through MSW's service worker and in Vitest through MSW's server,
where a request below `/api/` that no handler answers fails the test. An
end-to-end test opens a route's story in a built Storybook,
`iframe.html?id=routes--servers&viewMode=story`, and drives the page with
the fake gateway's data.

With `pnpm dev`, start the host of `fundusstack` with
`FUNDUS_DEV_REMOTES=mcp-gateway=http://localhost:3001` (see
`apps/module-platform` there); the dev server has no hot reload, so reload
the page after a change. Axe checks every story for WCAG 2.2 AA in jsdom,
except colour contrast, which the Storybook a11y panel checks in a browser.
