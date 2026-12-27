# @fundusstack/gateway-contracts

## 0.87.0

### Minor Changes

- 1d512b7: **Breaking.** The package is now `@fundusstack/gateway-contracts` (before: `@fundusstack/mcp-gateway-contracts`). The slug is `gateway`, and events, permissions, object types and extension points start with `gateway` instead of `mcp-gateway`.

## 0.15.2

### Patch Changes

- 1f11077: Built with `@fundusstack/module-sdk` 0.86.0. Nothing it exports changed.

## 0.15.1

### Patch Changes

- d005e04: Built with `@fundusstack/module-sdk` 0.85.0. Nothing it exports changed.

## 0.15.0

### Minor Changes

- da3156a: Add the guided tour: its steps per focus (`TOUR_STEPS`, `TOUR_CALLS`, `isStepOfFocus`) and the events `mcp-gateway.tour.started`, `.step_reached`, `.tool_called`, `.left` and `.finished`, which name nobody and have no audience.

### Patch Changes

- e6ea32f: A deleted tenant leaves nothing behind for good (`FUN-554`). The gateway no longer sends `mcp-gateway.tenant_data.purged` for a tenant that is deleted itself: the platform takes no event of such a tenant, so every one was given up after ten attempts and stayed in the outbox. The final deletion now deletes the tenant's outbox too. When only the gateway's data of a tenant is deleted, the event is sent as before.

  Handled platform events are forgotten after 30 days also for a deleted tenant, together with what earlier versions left in its outbox. `durations.lifecycleSweep` (1 hour) sets how often.

## 0.14.0

### Minor Changes

- db3a65d: `DEMO_FEATURES` and `IDemoFeatureName`: the features of the gateway that are off in demos, `connect_servers` and `connect_accounts`.

## 0.13.0

### Minor Changes

- b6d7bb1: The permission `mcp-gateway.manage_settings` (`PERMISSIONS.manageSettings`) and the event `mcp-gateway.settings.changed`, with the old and the new value of each changed gateway setting.

## 0.12.0

### Minor Changes

- 6cfe78b: `mcp-gateway.gateway.provisioned` may also have the gateway itself (`system`) as its actor: the gateway provisions itself when the platform enables it for a tenant.

## 0.11.1

### Patch Changes

- af67204: The event data schemas are split into one file each and carry explicit types, so the package builds with `isolatedDeclarations`. The exported names and types are unchanged.

## 0.11.0

### Minor Changes

- c6e4a1f: BREAKING: the boolean fields of the events follow the names of the code style (a question with `is` or `should`):

  - `mcp-gateway.server.approved`: `selfApproved` → `isSelfApproved`
  - `mcp-gateway.server.observe_mode_changed`: `observed` → `isObserved`
  - `mcp-gateway.permission.granted` and `mcp-gateway.permission.revoked`: `includeSubteams` → `shouldIncludeSubteams`

## 0.10.0

### Minor Changes

- 0fbe7d9: BREAKING: the exports follow the names of the code style. `slug` is now `SLUG` and `permissions` is `PERMISSIONS`; the types carry the prefix `I`: `IEventDefinition`, `IMcpGatewayActor`, `IMcpGatewayEvent`, `IMcpGatewayEventAudience`, `IMcpGatewayEventData`, `IMcpGatewayEventType`, `IServerTabMeta` and `IServerTabsProps`. Their shapes and the event payloads do not change.

### Patch Changes

- d7a9ac2: The files of `SLUG` and `PERMISSIONS` carry the case their imports name, so the package builds on a case-sensitive file system again.

## 0.9.0

### Minor Changes

- 1fcf911: BREAKING: the published files moved. The subpath `./extension-points` is now built to `dist/extension-points.js` and `dist/extension-points.d.ts` instead of `dist/extensionPoints.*`, so a direct import of a file in `dist/` breaks. Imports by the package's subpaths (`@fundusstack/mcp-gateway-contracts` and `@fundusstack/mcp-gateway-contracts/extension-points`) and the exports' names and behaviour do not change. The sources are sorted into the folders of the code style (`constants/`, `schemas/`, `services/`, `events/`), and the package tests moved to `test/` and import the package by its name.

## 0.8.0

### Minor Changes

- 536b4b8: Re-identifying and connecting an account are rights only people hold, enforced by the platform (FUN-272): the manifest marks `mcp-gateway.reidentify_audit` and the new `mcp-gateway.connect_accounts` with `isPeopleOnly`, and the gateway no longer compares the kind of principal. A service account, which can hold neither, gets `403` `permission_missing` instead of `person_required` or `connection_needs_user`. Starting and completing a connection now need `mcp-gateway.connect_accounts` besides `mcp-gateway.use`: give it to the people who connect their own accounts (for example through the role `member`). `permissions.connectAccounts` names it.

## 0.7.0

### Minor Changes

- f4fb3e4: **Breaking:** `mcp-gateway.background_work.paused` and `mcp-gateway.background_work.resumed` are removed from `eventCatalogue`, `eventTypes` and `eventSchema`; the gateway no longer follows licences.
- 9cfc4b6: `eventSchema` takes the platform's ids as UUIDv7: the id of a `user` or `service_account` actor and the `subjectId` of `mcp-gateway.permission.granted` and `mcp-gateway.permission.revoked` are UUIDv7 instead of `usr_…`, `sac_…` and `tea_…`, and an audience entry's `resource` may name a tenant by its UUID (`tenant:<uuid>`). Pseudonyms stay `psn_…`.

## 0.6.1

### Patch Changes

- 833435e: The package is built with `@fundusstack/tsconfig` instead of `@funduslabs/tsconfig`, and the description of `idSchema` names `@fundusstack/core`. The published code is unchanged.

## 0.6.0

### Minor Changes

- 068be0e: Breaking: the plugin slots are replaced by extension points. `slots` and `ServerDetailTabsProps` are removed; the new entry `@fundusstack/mcp-gateway-contracts/extension-points` exports `serverTabs`, the extension point `mcp-gateway.server.tabs` (tabs on the page of an MCP server, any number of `component` plugins with `meta` `{ label: { en, de } }` and the props `{ serverId }`), and its types `ServerTabMeta` and `ServerTabsProps`. The entry needs `@fundusstack/module-sdk` 0.9 or a later 0.x as an optional peer dependency; the root entry does not. The earlier `manifest` no longer declares the console's navigation or slots, which are part of the console's module configuration now.
- e91e5bd: Breaking: the package exports only what other products and modules need: the events (`eventCatalogue`, `eventTypes`, `eventSchema` and their types), `permissions`, `spiceDbPermissionNameOf`, `slug` and the extension points. `manifest`, `manifestPath`, `mcpErrorCodes`, `schemaFragment`, `schemaTypes`, `objectPermissions` and `eventAudienceOf` are removed; the service keeps them itself. `eventSchema` still requires the audience of each event type. The package no longer depends on `@funduslabs/manifest`.

## 0.5.0

### Minor Changes

- 2734258: **Breaking:** the events are in the plain envelope of the platform's webhooks and realtime channel. `eventSchema` and `McpGatewayEvent` have exactly `id`, `type`, `tenantId`, `occurredAt`, `actor`, `data` and `audience`, without `source`. Every type is `mcp-gateway.<resource>.<event>`, such as `mcp-gateway.server.registered` (before `mcp_gateway.server_registered`), and the keys of `eventCatalogue` and `eventTypes` follow. A pseudonym as actor is `{ type: "user", id: "psn_…" }` without `pseudonymous`, the gateway is `{ type: "system" }` without an id, and a service account's `act` is `{ sub }`. `eventPrefix` and `eventSource` are gone, and so is the dependency on `@funduslabs/core`. The new type `McpGatewayEventAudience` is an entry of `audience`. The deprecated `manifest` still lists the earlier types, which fundus-platform 0.2 accepts.

### Patch Changes

- c53774f: A new version of the console module, which stores the secret of a `stored_secret` server.

## 0.4.0

### Minor Changes

- e6c3ada: **Breaking:** the values of `permissions` are named by the slug, `mcp-gateway.<name>` (before `mcp_gateway.<name>`), as the platform names them since it composes permission ids from the product slug. The SpiceDB names do not change (`tenant#mcp_gateway_<name>`); the new `spiceDbPermissionNameOf` turns one into the other. `manifest` and `manifestPath` are deprecated: they are the manifest in the earlier format that the service still serves at `/fundus-manifest.json`, while it builds the current one itself and serves it at `/.well-known/fundus-manifest`.

## 0.3.0

### Minor Changes

- 3fb5000: Every operation lies below `/api/mcp-gateway/v1/` or `/.well-known/` (§ 8.2), in the service as at the tenant origin. A request the proxy of `fundus-platform` 0.2 forwards without the prefix (`/v1/…`) gets it back before routing, so both that platform and `service-gateway` reach the same routes. **Breaking:** the MCP endpoint is `/api/mcp-gateway/v1/mcp/{id}` (the virtual server's slug; the manifest's `oauthResources` is `/v1/mcp/{id}`), and the platform delivers its events to `/api/mcp-gateway/v1/webhooks/platform`. The service publishes its OpenAPI document at `/.well-known/fundus-openapi/v1`. The SDK calls the full paths against the tenant origin. `openapi:check` also fails on a path outside the prefix and on a path parameter other than `{id}` or `{<type>Id}`; health, version and the manifest stay at their paths until FUN-250 and FUN-181 move the stack's contract.
- f5f6c87: **Breaking:** the packages move from `@funduslabs` on GitHub Packages to
  `@fundusstack` on npm (`https://registry.npmjs.org/`). The code is the same;
  only the name and the registry change. Releases of the old names stop, and
  the old names are deprecated.

  Migrate a consumer once: replace `@funduslabs/mcp-gateway-` with
  `@fundusstack/mcp-gateway-` in every `package.json` and import, map
  `@fundusstack` to `https://registry.npmjs.org/` in `.npmrc` with a token of
  the npm organisation `fundusstack` (the packages are restricted), and run
  `pnpm install`. The `fundusstack` packages these depend on still come from
  `@funduslabs` on GitHub Packages.

- 201736d: Every resource of the gateway has a UUIDv7 as its id (§ 8.7 (1)), declared with `format: uuid` (component `Id`); references to the platform's tenants, users, teams and service accounts keep its ids (`PlatformId`). **Breaking:** `idPrefixes` and `IdPrefix` are removed from the contracts, and the event `data` of the catalogue accepts only UUIDv7s for the gateway's ids. The SDK refuses an id that is no UUIDv7 before it sends a request. Migration `0019_uuid_resource_ids` checks the id of every table of the gateway's resources and does not convert the prefixed ids of earlier versions: it fails on a database that holds them, so create the database anew.

## 0.2.0

### Minor Changes

- 9de2807: The console manages access: who has access to a server, a tool or a virtual server, with grant (users, teams with or without subteams, service accounts, picked from the platform's directory) and revoke and the template's recommended permissions; "what may this person or team do?" with every tool's decision explained in one sentence; observe mode per server with what enforcement would have blocked and links to the audit records; and kill switches for servers, tools and persons, with a required reason to stop and to lift. The manifest's navigation lists the new area Kill switches (`/kill-switches`, `use_kill_switch`), the global stop.
- 300a7bf: The console's audit explorer: the pseudonymised calls of a time range filtered by decision, virtual server, server, tool and caller, with "why was this blocked?" and the next step per call, the export of the filtered range as JSON or OCSF, and the four-eyes re-identification (request from a call or a pseudonym, an inbox for the second person, one reveal to the requester in a view marked as re-identified).
- 701676d: The console's catalog for business users: search the virtual servers and tools you can use (the others on request, each with why not and the next step), descriptions in English and German, connect your own account where a tool needs it, and set up Claude, Cursor, VS Code or any other MCP client with an install link or a copyable command and configuration. Each catalog tool now names its server (`serverId`), so a personal connection can be started from the catalog. The SDK's catalog now requires `serverId`: use it with a gateway of this release or later.
- 622f521: The manifest lists the console's navigation (Overview, Catalog, My connections, Servers, Access, Audit) and requires platform `^0.2`, the minor `module-mcp-gateway` is built against.
- e2e5cad: The console's overview starts from questions, not menus: "What was blocked?", "Which clients access which systems?", "What is waiting for me?", "What would enforcement block?" and "Is anything stopped?", each answered from the overview API for the viewers whose permissions it serves, with links into the filtered audit explorer, inboxes, kill switches and blocked servers, and the stop itself for who may use the kill switch.
- df4d3f4: The console manages servers and approvals: a server list with status, owner, tools and last discovery and filters; registration from a catalog template or with the server's details, which shows what the discovery found and the next step; a server page with its overview, tools and their pinned definitions, credential configuration (references only), the virtual servers using it and its approval history; blocking and unblocking with a reason; and the new area Approvals (`/approvals`, `approve_servers`), where approvers approve or reject servers and re-approve changed tool definitions from a readable diff. The manifest's navigation lists Approvals.
- de23250: The manifest's navigation lists the console area Virtual servers (`/virtual-servers`, `manage_servers`), where `module-mcp-gateway` now creates, edits and deletes virtual servers and shows their MCP URL.
- 73bda30: Add the id prefix `mca` (`idPrefixes.connectionAuthorization`) of the authorizations people start to connect their accounts to target systems.
- d7f5165: **Breaking:** remove the eight call event types `mcp_gateway.tool_called`, `mcp_gateway.tool_denied`, `mcp_gateway.prompt_retrieved`, `mcp_gateway.prompt_denied`, `mcp_gateway.resource_read`, `mcp_gateway.resource_denied`, `mcp_gateway.completion_requested` and `mcp_gateway.completion_denied`, with their `data` schemas, from `eventCatalogue`, `eventSchema`, `eventTypes`, `McpGatewayEventType` and the manifest. A call changes nothing, so it is no event: it goes only to the audit log, which a SIEM imports as a JSON or OCSF export. Only changes of state are events. A consumer that names one of these types no longer compiles; drop it.
- 7d5b7bb: The gateway handles the platform's lifecycle events: `POST /webhooks/platform` receives signed Standard Webhooks (`platform.webhookSecret`), idempotent by `webhook-id`, for tenants that hold the gateway's license. `user.deleted` erases the person (grants revoked, kill switches ended, connections revoked at the target, open re-identifications closed, pseudonym mapping forgotten), `user.deactivated` revokes the person's connections, `license.*` pauses or resumes the tenant's definition checks with its license's access, and `license.data_purge_due` purges the tenant's data once the platform confirms it is due, refusing its requests meanwhile (`503` `tenant_purging`). New event types `mcp_gateway.person_erased`, `mcp_gateway.background_work_paused` and `mcp_gateway.background_work_resumed`.
- 695263e: The SpiceDB fragment no longer takes wildcard subjects, which the platform refuses: `approved`, `blocked` and `observed` of a server, tool or prompt are relations to the tenant's `mcp_gateway/gateway` and hold for everyone it admits (amended on 2026-12-03). `mcp_gateway/server` gains the permission `observing`, which `tool#admit` reads instead of the relation `observed`.
- 8deabe7: Add the event type `mcp_gateway.gateway_provisioned` (empty `data`, an administrator as actor, audience `manage_servers`): the gateway emits it when a tenant's gateway is provisioned and its SpiceDB object `mcp_gateway/gateway:<tenantId>` is written.
- 13d61c5: Add `mcpErrorCodes`, the JSON-RPC error codes of the MCP endpoint. The gateway's refusals move out of the JSON-RPC reserved range, which MCP 2026-07-28 forbids for new codes: `-31001` permission missing, `-31002` awaiting approval, `-31003` stopped, `-31004` connection missing, `-31005` upstream unavailable or server unchecked, `-31006` response too large, `-31007` input refused.

### Patch Changes

- cd343cf: Comments, descriptions of the API and guides no longer cite internal decision records.
- 016b1fb: The console loads again on `fundus-platform` 0.2.2, which the bundle and the Helm chart run. That platform shares `@funduslabs/module-sdk` 0.3.0 as a singleton, while the console was built against 0.2.0 and required `^0.2.0`, so every console page answered "MCP Gateway is unavailable". The console is now built against 0.3.0, so its pages need `fundus-platform` 0.2.2 or a later 0.2.x. On 0.2.0 and 0.2.1 the platform reports the console as unavailable, while the API and the MCP endpoint are unchanged. `requiredPlatformVersion` stays `^0.2`, since the manifest names a minor only. The contracts patch gives the rebuilt console a new versioned path.
- ad9e035: The schema fragment's comment on `server#approved` says when it is removed now: when the server is blocked or its URL changes, no longer when a tool definition changes.
- a3d8b59: The documentation of `permissions.use` says that the gateway checks it on every request, not the platform's proxy.

## 0.1.0

### Minor Changes

- 4711313: Add the access model and the event catalogue: `permissions` (the tenant-wide permissions of ADR 0001, declared in the manifest with English and German texts), `schemaFragment` (the SpiceDB fragment of ADR 0001 §2) with `schemaTypes` and `objectPermissions`, and `eventCatalogue` with a strict zod schema of `data`, the actors it allows and the realtime audience of every event type, plus `eventTypes`, `eventSchema`, `eventAudienceOf` and the types `McpGatewayEventType`, `McpGatewayEventData`, `McpGatewayEvent` and `EventDefinition`. The manifest moves to manifest version 1 of `@funduslabs/manifest` 0.2 (`manifestVersion`, localized `name` and `description`, `requiredPlatformVersion` `^0.0`, `eventPrefix`, `module`, the offered `slots`) and declares the permissions, the fragment and every event type.
- d566a72: Add `@funduslabs/mcp-gateway-contracts`: the gateway's `manifest` (validated with `@funduslabs/manifest`, served at `manifestPath`), its `slug`, `eventPrefix` (`mcp_gateway`) and `eventSource` (`fundus-mcp-gateway`), the `idPrefixes` for `createId`, and the plugin `slots` the console offers with their props (`ServerDetailTabsProps`).
