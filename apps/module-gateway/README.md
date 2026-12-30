# @fundusstack/module-gateway

The console of the Gateway: the module `gateway` of the Fundus
platform, which the platform host `app-platform` loads below `/gateway`
for users with `gateway.use`.
It has no login, layout, router root or token handling of its own: the host
provides them, and the module talks to the platform only through
`@fundusstack/module-sdk`. It needs a platform that loads module
configurations, with `@fundusstack/module-sdk` 0.90 (the `platform` range the
build writes into the configuration), such as the platform 0.90.0
(`app-platform` 0.90.0), which shares `@fundusstack/module-sdk` 0.90.0 with
its modules.

## How it is loaded

1. `src/module.ts` is the module configuration, the result of
   `defineModule`: slug, version, `isEnabled` (`gateway.use`), the
   extension point it offers (`serverTabs`) and its plugins, one of
   `platformRoutes` with the pages, one of `platformNavigationItems` per
   area and, in the build with the guided tour, one of `platformTours`. It
   imports only the module SDK and the contracts package; the pages load
   behind the routes plugin's `load`.
2. `pnpm build` builds it with the preset of `@fundusstack/module-sdk/build`
   (`rsbuild.config.ts`): remote `fundus_gateway`, only `./module`
   exposed, `react`, `react-dom`, TanStack Router and Query,
   `@fundusstack/module-sdk` with its `/components` shared as strict
   singletons the host provides, addresses relative to `mf-manifest.json`
   and a content hash in every other file name.
   `scripts/checkModuleEntry.ts` then fails the build when importing the
   module configuration would load more than one small file or any page
   code.
3. The image `module-gateway` serves `dist/` as static files
   ([The image](#the-image)); the service's image holds none of them.
4. The platform's module proxy serves those files to browsers below
   `/_modules/gateway/`. The host loads `./module`, checks it, runs
   `isEnabled` of the module and of every plugin, mounts the pages below
   `/gateway` and shows the navigation items the user may see.

What the console offers other modules, the plugins it adds and the events
it receives are in [.docs/extension-points.md](../../.docs/extension-points.md).

## The image

`Dockerfile` builds the image `module-gateway`: `dist/` in `/srv` and
`server/serve.ts`, bundled with `@fundusstack/server-sdk/static` into one file
(`bundle/serve.js`, written by `pnpm build`), on Node.js alone. It is the
same server as in fundusstack's `app-platform` image. The image holds no code
of the service, and the service's image holds no file of the module, so
either can be updated without the other.

- It listens on port 8080. `mf-manifest.json` is `no-cache`, every file below
  `/static/` (each name has a content hash) is cached for good, and any other
  path is `404`.
- **Mutual TLS.** With the section `moduleGateway` of the
  `fundus.config.yaml` that the installation mounts at
  `/etc/fundus/fundus.config.yaml`, it serves only HTTPS with a certificate of
  the internal authority. It answers `403` to a client without a certificate
  of that authority, so only the platform's proxy, which fetches the module
  for its module proxy, gets the files. Renewed certificate files are read
  without a restart. Without `tls` (the image's own file) it serves plain
  HTTP, for development.
- `/health/live` and `/health/ready` answer without a client certificate, for
  the kubelet. `node /app/serve.js health` is the image's health check.

```yaml
# fundus.config.yaml of the module's containers
moduleGateway:
  tls:
    certificateFile: /run/fundus/tls/tls.crt
    privateKeyFile: /run/fundus/tls/tls.key
    authorityFile: /run/fundus/tls/ca.crt
```

```bash
docker build -f apps/module-gateway/Dockerfile -t module-gateway .
```

## Layout

| Path                                | Contents                                                                                           |
| ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| `src/module.ts`                     | `./module`: the module configuration                                                               |
| `src/routes/`                       | One file per route (`<name>Route.tsx`); `consoleRoute.tsx` is the layout with the console's texts  |
| `src/routes/*.stories.tsx`          | The stories of each route: the module configuration mounted as the host mounts it, at its path     |
| `src/modules/<area>/`               | One folder per area: its pages and other components, hooks, services, constants, interfaces, tests |
| `src/components/`                   | What several areas show: the page frame (`ConsolePage`), names, server status, kill switch dialogs |
| `src/hooks/`, `src/services/`       | Hooks and functions that several areas use                                                         |
| `src/constants/`, `src/interfaces/` | The areas (`consoleAreas`); the shared interfaces and props types                                  |
| `src/providers/`                    | The console's texts (`ConsoleI18nProvider`, `MaskedTexts`) and the page provider of stories        |
| `src/locales/<language>/`           | `translation.json`: the console's texts in English (`en`) and German (`de`)                        |
| `scripts/checkModuleEntry.ts`       | The check of the build output                                                                      |
| `server/serve.ts`, `Dockerfile`     | The image: the static server and its build                                                         |
| `.storybook/`                       | Storybook: the API of every story mocked with MSW (`@fundusstack/module-sdk/storybook`)            |
| `test/*.spec.ts`                    | The module tests: Playwright against the built Storybook                                           |
| `test/fixtures/`                    | The fake gateway, its fixtures, the page provider and the route stories' frame                     |

The module ships no CSS: the host serves the design system's stylesheet, so
only classes in it have an effect (`test/classes.spec.ts`). `ConsolePage` and
`ConsoleSection` set the space between the parts of a page, forms and dialogs
take `STACK_CLASS`, and `test/stories.spec.ts` fails when parts touch.

## The areas

| Area            | Path                       | Permission (hides only)             |
| --------------- | -------------------------- | ----------------------------------- |
| Overview        | `/gateway`                 | per card, see [Overview](#overview) |
| Catalog         | `/gateway/catalog`         |                                     |
| My connections  | `/gateway/connections`     |                                     |
| Servers         | `/gateway/servers`         | `gateway.manage_servers`            |
| Approvals       | `/gateway/approvals`       | `gateway.approve_servers`           |
| Virtual servers | `/gateway/virtual-servers` | `gateway.manage_servers`            |
| Access          | `/gateway/access`          | `gateway.manage_servers`            |
| Kill switches   | `/gateway/kill-switches`   | `gateway.use_kill_switch`           |
| Audit           | `/gateway/audit`           | `gateway.read_audit`                |
| Settings        | `/gateway/settings`        | `gateway.manage_settings`           |

The sidebar entries are the navigation plugins of `src/module.ts`, each
enabled only with its area's permission; `src/constants/consoleAreas.ts` lists
the same paths and permissions, and a test keeps both equal. Without an
area's permission its page says so instead of showing content. Permissions
only hide: the service enforces every one.

## Guided tour

`src/modules/tour/` leads a person through the pages above, with the real data
and the real buttons. **It is off unless an installation switches it on**,
with `tour.enabled` of the
[chart](../../deploy/charts/module-gateway/README.md), or `directory:
/srv-tour` in the section `moduleGateway` of the Compose bundle. The host
decides from the module configuration alone whether there is a tour, before
any request, so the switch chooses between two builds of the same image:
`dist/` (`/srv`) has nothing that shows the tour or asks for it (only its
texts, unused, in the language files), `dist-tour/` (`/srv-tour`) has it. Both
come from the same code: `globalThis.isTourOffered` (`src/globals.d.ts`) is a
constant of each build. `pnpm dev` has the tour: open
`/gateway?action=start-tour`.

- **Texts:** the section `tour` of `src/locales/{en,de}/translation.json`,
  and nowhere else. **Steps:** `TOUR_STEPS` of the contracts package, in
  order per focus; the page of each is in `TOUR_PAGES`. A step whose page
  the person may not open is left out.
- **Start:** `?action=start-tour` on any page. The host opens it in demos,
  from the plugin of `platformTours`. The first card asks everybody
  what they want to see; the general tour is preselected.
- **Place:** the card belongs to the layout around the pages
  (`consoleRoute.tsx`), above the page and in its flow, so it covers nothing
  on a phone. On the way on, the focus goes to the card's heading.
- **Progress:** kept by the service per person (`/v1/me/tour`), never in the
  browser. Where the tour is switched on, every load of the console reads it
  once, so a running tour is still there after a reload. A way on is stored
  first and shown then.
- **Changed data:** steps about a request, a stop, a blocked or an observed
  server look at the data and explain when there is none any more.
- **Own call:** with an MCP client by the setup page of the catalog, noticed
  as a new record of the audit log; the log names nobody, so a colleague's
  call at that moment counts too, and without `gateway.read_audit` none
  is noticed. Or from the browser (`useExampleCall`): one `tools/call` to
  the same MCP endpoint with the person's session, under the same grants,
  approvals and kill switches, with the client "Console" in the audit log.
  `EXAMPLE_CALL` names the example data of a demo it reads.

## Overview

`src/modules/overview/` is the start page: it answers questions instead of
offering menus, one card per question, each linking to its filtered detail
view:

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
client with a single user would name that person. A part the
gateway answers with `null` the viewer may not decide or read, and it is
left out rather than shown as zero, and so is a part the viewer's current
permissions do not cover, whatever a cached answer holds. The period ends
when it is chosen; "Count up to now" moves it to now. The would-be denials
name tools and servers only to who may read servers, as the overview's
own answers do. Reasons of kill switches and blocks and
stopped people stay in the lists. Without any of these permissions the page
shows the way to the catalog.

## Catalog and My connections

`src/modules/catalog/` is where business users start,
with `gateway.use` only. `/catalog` lists the virtual servers by name
with a search over their names, descriptions and tools, showing only the
tools the person can use now (`filter[isUsable]=true`); a switch shows the
others too, each with why not (no access, stopped, awaiting approval,
server unreachable) and the next step. `/catalog/<id>` shows one virtual
server: "Connect your account" for every server whose tools need the
person's own account at the target system and that is not connected yet;
the client setup (`/v1/catalog/virtual-servers/{id}/client-setup`): the MCP
URL and, per client (Claude, Cursor, VS Code, others), the install link,
command and configuration file, each copyable, with one sentence on
sign-in; and the tools with their descriptions in the console's language
and whether the person can use each.

`src/modules/connections/` lists the person's connections with status and
last use, revokes one after a confirmation, connects a broken one again,
and is where the gateway returns the browser after a connection
(`?connected=` or `?error=`) and where a refused MCP call links
(`?server=`). The person's own audit records are not shown: there is no
self-view.

## Servers and approvals

`src/modules/servers/` manages the servers on `/v1/servers`: the list (status, owner, tools, last discovery; filters by
status, kept in the URL's `status` so the overview can link to the blocked
servers, "only mine" and a search), registration from a catalog template
(`/v1/templates`, with its URL variables) or with the details given
directly (MCP URL, prefix, owner, credential mode; the MCP URL in the
platform's `UrlField`, where people can also choose an address that another
module offers with `platform.url-sources`), sent with an
`Idempotency-Key`, and a server page. The page says where the server stands
and the next step, and who takes it: configure the credential, connect an
account, wait for or give the approval, review changed definitions, or
build a virtual server. Its tabs show the overview, the tools with their
pinned and listed definition hashes and schemas, the credential
configuration (mode and platform secret, never a value; administrators
choose or remove it with the platform's `SecretField`; for people's own
accounts the OAuth client registered at the provider by hand and the scopes
the gateway asks for, which administrators enter, change or remove), the virtual servers using it and its
approval history. Approvers block and unblock it with a reason, kept as
`statusReason`.

In a demo of the platform the features `connect_servers` and
`connect_accounts` are off. `FeatureOffNotice` shows the platform's shared
explanation, with "Talk to us" when the installation names an address, in
place of the button and the page for a new server, the forms of its
credentials and the buttons that connect an account. While the platform does
not say whether this is a demo they stay, and the service decides.

`src/modules/approvals/` is the inbox of `/v1/approvals` for approvers:
pending requests first, with what, who asked, why and when, and warnings
such as a shared credential or suspicious text. A request's page shows what is approved
exactly as it was when it was opened: a server's URL, credential mode and
tool definitions, or the line diff of a changed or new tool definition,
member by member (descriptions first), with removed and added lines named
in words. Passages of the definitions that may be hidden instructions
(`findings`) are marked in a table with their place and why they are
suspicious. Without a finding the page shows none and does not call the
definitions safe: it always says that the check does not find everything.
Approve takes an optional reason, or a required one despite a finding,
reject a required one, as the request's policy says; a requester whom the policy keeps from deciding is
told who decides.

Buttons follow the session's permissions (`approve_servers` for
decisions and block, `manage_servers` for registration and credentials)
and what the answer allows (only an approved server can be blocked, only
a pending request decided); the service decides every request, and each
refusal names the next step. Other modules add tabs to the server page
through the extension point `gateway.server.tabs` (`serverTabs`), after
the gateway's own; without such a plugin the page shows only its own tabs.

## Virtual servers

`src/modules/virtualServers/` builds virtual servers on `/v1/virtual-servers`: the list (name, tools, servers, last change; a search over
name, URL name and description), a form to create and edit (name, URL name
proposed from the name and fixed once created, description, tools of
approved servers grouped by server with a search) that shows the names
clients see and refuses colliding ones before saving, and a detail page
with the MCP URL `https://<tenant-host>/api/gateway/v1/mcp/<slug>`, the
tools with the status of their servers (a tool of a blocked, rejected or
removed server is unavailable), who has access to its tools and deletion
after a confirmation. Changes are sent with the `ETag` they were read
with, so another person's change is not overwritten (`412`). The list shows
the last change; the last call follows once the audit log records calls.
Its "Who has access" lists the grants on its tools and on their servers'
tools, each linked to its server's access.

"Size of the tool list" on the detail page estimates how many tokens the
list takes in the AI model's context (`toolListSizeOf`): the JSON of every
tool clients see, as `tools/list` sends it (exposed name, title,
description, input and output schema, annotations), at four bytes per
token. It is an estimate, because every model counts differently, and the
most a person can get, because `tools/list` leaves out the tools they may
not use. Tools clients do not see do not count, nor do members the API does
not return, such as icons. The section names the five tools with the
longest descriptions, and from 10,000 tokens it hints that the list is
unusually large.

## Access, observe mode and kill switches

`src/modules/access/` decides who may call which tool. `/access` lists the approved and blocked servers with whether their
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

`src/modules/killSwitches/` is the global stop (`/kill-switches`,
`use_kill_switch`): stop a server, a tool or a person with a required
reason, what is stopped now with lift (a required reason too), and the
latest lifted ones. The server page offers the same kill switch, observe
mode for approvers and a link to who has access.

People, teams and service accounts are picked from the platform's
directory through `@fundusstack/platform-sdk/react` when the session holds
`platform.view_directory`, and shown by name; without it the console asks
for the id (a UUID, as the platform issues them), which the gateway checks
against the organisation, and shows kind and id.

## Audit

`src/modules/audit/` is the audit explorer on `/v1/audit-records`
for holders of `gateway.read_audit`: the calls of a time range (the
last hour, day, 7 or 30 days, or a custom range), newest first, filtered by
decision, virtual server, server, tool and caller. A preset range ends when
it was chosen, so the list and an export hold what its label names; "Show
newer calls" moves it to now. The filters live in the
URL's search parameters (`range`, `from`, `to`, `decision`,
`virtualServer`, `server`, `tool`, `principal`, `record`), so a filtered
view can be linked, as the would-be denials of the access screens do.
There is no filter by MCP client: the API keeps the client out, since a
client with a single user names that user.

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

Re-identification needs `read_audit` and
`reidentify_audit`. A person asks from a call's details or from a list
filtered by a pseudonym (citing the calls of it shown, at most 100), with a
reason of 20 to 2,000 characters. `/gateway/audit/reidentifications`
is the inbox: open requests first, with what the session is to do. A
request's page shows the pseudonym, who asked and why, the cited calls and
the deadline; a second person approves or rejects it with a comment (the
requester is told someone else decides); the requester reveals an approved
request once, after a confirmation. The identity (name, user id and the
client of each cited call) is shown only in that page, under a marking that
the view is re-identified and recorded. The texts say that a pseudonym
stands for one person in all of its calls, so the identity covers them all. The identity is never cached: the reveal is called
directly, not as a TanStack mutation, its answer lives in component state
keyed by tenant, session and request, and only the request (without the
identity) goes into the query cache; opened again, the request says it was
revealed.

## Settings

`src/modules/settings/` is the page `/gateway/settings` on
`/v1/settings` and `/v1/setting-changes`: the switch "Nobody approves their
own server", changed after a confirmation by holders of
`gateway.manage_settings`, and the table of every change with who, when,
the value before and after. Holders of `gateway.read_audit` read both
without the switch; the audit log links there, since the navigation item
follows `manage_settings`. A hint says when only one person, or nobody, may
approve servers: with the rule on, that person's own servers wait for good.
When the gateway cannot count them (without `platform.view_directory`), the
hint asks to check it.

With the rule on, the page of a server and of its approval request tell its
author (`author` of the request) that another approver decides, and offer
them no decision.

## Recordings and usage events

A platform can have a module that records the screen of people who agreed, and
one that receives usage events. The console knows neither. It sets the
[marks for recordings](https://www.npmjs.com/package/@fundusstack/module-sdk)
of the module SDK (`hasRecordingMarks` in `src/module.ts`) and reports the
steps of its flows. Without such a module nothing happens.

**Marks.** Every text is masked unless it has a mark, so a forgotten one hides
too much and never too little.

| What                                                                                | How                                                                      |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| A text of our own without an inserted value                                         | `i18n.fixed(key)`: readable                                              |
| Names of servers, tools, roles, teams and people, reasons, texts with such a value  | `i18n.t(key, values)` or the value itself: masked                        |
| A string, such as `aria-label`, a placeholder or a toast                            | `i18n.t(key)`: masked                                                    |
| A call in the audit log, and the pages for re-identification                        | Inside `MaskedTexts`, where `i18n.fixed` masks, too                      |
| The registration of a server, and its credentials with the form of the OAuth client | `NEVER_RECORDED_PAGE` on the route, `NeverRecord` around the tab: absent |

`i18n.fixed` gives a React node. Never put it into a template string or a
`join`. Whatever shows or takes a credential goes inside `NeverRecord`.

**Usage events.** These flows report that they started, succeeded, were refused
(with the code of the error) or were left. An event never has a name, an id or
a text a person entered.

| Flow                    | Begins with                                                              |
| ----------------------- | ------------------------------------------------------------------------ |
| `register_server`       | The page that registers a server                                         |
| `create_virtual_server` | The page of a new virtual server                                         |
| `decide_approval`       | The dialog that approves or rejects a request                            |
| `change_access`         | The dialog of a grant, a recommendation or a revocation                  |
| `use_kill_switch`       | The dialog that stops a server, a tool or a person; not lifting the stop |
| `connect_application`   | The click that sends the person to the target system                     |
| `take_tour`             | Starting or continuing the guided tour                                   |
| `tour_<step>`           | Reaching a step of the tour, one flow for each of `TOUR_STEPS`           |
| `call_tool_in_tour`     | The click that calls the example tool from the browser in the tour       |

A dialog or form reports with `useUsageFlow`: the hook of its request wraps the
call in `flow.track`, and a refused form calls `flow.fail()`.
`connect_application` leaves the console and ends in My connections
(`useReportConnection`), on another page load. So its duration is 0, and its
end is lost when nobody receives events yet at that moment.

The tour (`useTourReports`) reports a way on once it is stored, so a reload or a
failed request reports nothing. A step succeeds when the person goes on and is
cancelled when they leave the tour there; going back only starts the step
before. After a reload the durations are 0. No event has the chosen focus, but
some steps belong to one focus only. `call_tool_in_tour` says that a call was
made and whether it was answered, never which tool, with what or by which
server. The call of an own client is not reported: the audit log names nobody,
so it could be a colleague's.

`test/stories.spec.ts` checks the marks of every story against the values of
the fake gateway (`test/fixtures/constants/apiValues.ts`),
`test/recording.spec.ts` what is masked or absent, and `test/usage.spec.ts` the
steps of every flow.

## Adding a page

1. A component in `src/modules/<area>/components/`, inside `ConsolePage` (heading,
   permission, gateway client) and built from components of `@fundusstack/module-sdk/components`
   only: a module ships no CSS of its own and changes nothing outside its
   outlet.
2. A route file `src/routes/<name>Route.tsx` with
   `lazyRouteComponent(() => import(…), "<Page>")`, added to the children of
   `consoleRoute.tsx`; a new area also goes into `consoleAreas` and gets a
   navigation plugin in `src/module.ts`.
3. Every text in `src/locales/en/translation.json` and its German twin in
   `de/` (a test compares the keys), read with `useI18n()` of
   `src/hooks/useI18n.ts`: the console
   brings its own texts and follows the language of `useLanguage()`. A text
   of our own without an inserted value comes from `i18n.fixed`, everything
   else from `i18n.t`, see [Recordings and usage events](#recordings-and-usage-events).
4. Data only through hooks: those of `@fundusstack/gateway-sdk/react`,
   or a TanStack Query hook of the console's own in `hooks/` (no component
   calls `useQuery`, `useMutation` or the client itself); the client returns
   results, so a console hook unwraps them with `valueOrThrow` in its
   `queryFn` or `mutationFn`, and the refusal helpers (`services/*RefusalKeyOf`,
   `saveErrorOf`, `errorPointerOf`) read the `IApiError` with `apiErrorOf`;
   `ConsolePage` gives them a client on `usePlatform().fetch`, so the
   module never sees a token. Loaders use `context.platform` and
   `context.queryClient`. Server events of the gateway refetch the
   gateway's queries (`GatewayEvents`); events are never read as data.
5. Stories next to the page; parameters `platform` set permissions,
   language and the initial path of the fake platform of
   `@fundusstack/module-sdk/fakes`, `mockApi.handlers` the API through
   MSW, as named lists a story replaces by name
   (`{ gateway: gatewayHandlers() }`). `gatewayHandlers(fixtures)` answers
   like `fakeGateway(fixtures)`: servers, tools, credentials, templates,
   approvals, virtual servers, grants and permission checks, kill
   switches, would-be denials, the audit log and the platform's directory,
   with the service's rules; `unavailableGatewayHandlers()` answers `503`.
   Tests pass `fakeGateway()` as `fetch` where they need
   `changeDefinition` or `actAs`. Stories render inside a router, so links
   work. A new route `<name>Route.tsx` gets its stories in
   `<name>Route.stories.tsx` next to it (`at({ path, permissions, language, principal }, fixtures)`
   of `test/fixtures/routeStories.tsx`; the fake gateway answers as `principal`), and a module test in `test/` that
   opens one of them; `pnpm tests:missing` fails for a route without either.
6. A changeset for `@fundusstack/module-gateway`.

Every file of `src/` follows 07 Code style: one export per file, named like
the file (props interfaces as `I<Component>Props` in `interfaces/`), at most
200 lines per file and 40 per function, and every text from `t` or `fixed`. oxlint
checks the size limits, default exports and literal texts for the module
(`.oxlintrc.json`).

## Shared singletons

The build preset makes the module require `^` the installed version of
each shared singleton, and writes `^<major>.<minor>` of the installed
`@fundusstack/module-sdk` into the configuration's `platform`: the module
SDK is released in one version with the platform. So the catalog of
`pnpm-workspace.yaml` names exact versions of the singletons, those of the
platform release the console is built for, and raising one raises the
platform the console needs. The build fails when a singleton was bundled
or shared in another version.

## Development

```bash
pnpm build             # dist/ with mf-manifest.json, the check of ./module, then bundle/serve.js of the image
pnpm test:modules      # Playwright against storybook-static/ (pnpm build-storybook first): every story with axe, the flows
pnpm storybook         # http://localhost:6007, every page and route with its API mocked by MSW
pnpm build-storybook   # storybook-static/ with MSW's worker, for the module tests and end-to-end tests
pnpm dev               # the module on http://localhost:3001 and the development host on http://localhost:3000
```

Storybook needs neither the host, the service nor a sign-in: each story's
handlers (`parameters.mockApi.handlers`) answer its requests through
MSW's service worker.
The module tests (`test/*.spec.ts`, `@fundusstack/module-sdk/playwright`)
open a story of the built Storybook in Chromium,
`iframe.html?id=routes-servers--servers`, drive the page with the fake
gateway's data and read the test platform's toasts and requests from
`window.storyPlatform`, and the console's path and search parameters from
`window.consoleLocation` (`test/support/storyPlatform.ts`); a story that
opens a dialog through the URL, such as a call's details, shows it above
the page. A request below `/api/` that no handler answers,
or an uncaught error, fails the test. `test/stories.spec.ts` opens every
story and checks it with axe-core for WCAG 2.2 AA, colour contrast
included, fails for a route of the console that no story opens, and for a
route file without stories next to it. `pnpm check` runs the module
tests; `check:push` runs `pnpm tests:missing`.

`pnpm dev` starts the development host of the module SDK next to the
module: it loads `./module` through Module Federation as the platform does,
checks it, and shows its pages, navigation and the plugins of other
modules, with the permissions, language and theme of the test user set on
the page. There is no hot reload: reload the page after a change.
