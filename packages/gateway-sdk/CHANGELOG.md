# @fundusstack/gateway-sdk

## 0.95.1

No changes in this release.

## 0.95.0

### Patch Changes

- 1473e46: The SDK is built with the platform SDK 0.92.

## 0.94.0

### Patch Changes

- a5ab9e8: The SDK is built with the platform SDK 0.91.

## 0.93.0

No changes in this release.

## 0.92.0

### Patch Changes

- 24e912c: The SDK is built with the platform SDK 0.90.
- d51ef3b: The error that `valueOrThrow` throws has the `code` of the refusal, besides the whole `IApiError` as its `cause`.

## 0.91.0

### Patch Changes

- 87ec501: The SDK is built with the platform SDK 0.89.

## 0.90.0

### Minor Changes

- 7af54c6: A service of the installation can ask how many successful, failed and blocked tool calls the users it names made on a finished day (`POST /v1/gateways/{id}/count-tool-calls`, `audit.countToolCalls` in the SDK). A day has no totals when fewer than five of them made calls or almost all calls are of one, and it is answered for one list of users only. No person can hold the permission.

### Patch Changes

- 91a1e85: Counting the tool calls at the gateway of another organization is answered with `404` like at one that does not exist, as every other operation does, instead of `403`.

## 0.89.3

No changes in this release.

## 0.89.2

### Patch Changes

- 1fc556d: A server that waits for its registering person's connection (`connect_account`) and then refuses to list its tools with the new token no longer fails silently: the callback returns to My connections with `connected=<serverId>&discovery=<code>`, and the gateway logs the warning `pending discovery after connecting failed` with the server, the reason and the upstream JSON-RPC error code or HTTP status. The connection stays and the server keeps waiting, as before.

## 0.89.1

No changes in this release.

## 0.89.0

### Minor Changes

- 5a032f7: The package is public on npm: installing it needs no token.

## 0.88.1

### Patch Changes

- a2d6731: The SDK is built with the platform SDK 0.88.

## 0.88.0

### Minor Changes

- 60961df: The package now holds the contracts of the gateway and replaces `@fundusstack/gateway-contracts`: import the events, permissions, slug, demo features and tour from `@fundusstack/gateway-sdk/contracts`, and `serverTabs` from `@fundusstack/gateway-sdk/extension-points`. Nothing they export changed. The optional peer dependency `@fundusstack/module-sdk` accepts every version from 0.87 below 1.0. The package is no longer published to npm.

## 0.87.0

### Minor Changes

- 1d512b7: **Breaking.** The package is now `@fundusstack/gateway-sdk` (before: `@fundusstack/mcp-gateway-sdk`), calls `/api/gateway/v1`, and its names no longer carry `Mcp`.

## 0.22.0

### Minor Changes

- 1f11077: The SDK depends on `@fundusstack/platform-sdk` 0.86.0. Nothing it exports changed.

## 0.21.0

### Minor Changes

- d005e04: The SDK depends on `@fundusstack/platform-sdk` 0.85.0 in place of `@fundusstack/api-client` and `@fundusstack/core`, which are no longer published. Import `IResult` and the other basics from `@fundusstack/platform-sdk/core`, and `IApiError` from `@fundusstack/platform-sdk/api`. What the SDK itself exports is the same.

## 0.20.0

### Minor Changes

- 7f9b132: Add `tour.get` and `tour.update` and the hook `useTour`: how far the caller got in the guided tour of the console.

### Patch Changes

- cf29c8d: The client of an audit record can be "Console", for a call with a browser session.
- 9a8eb2e: The generated types name the `415` of the MCP endpoint and describe that it also takes the session of the console.

## 0.19.1

### Patch Changes

- 7a91678: The generated types describe the refusals `feature_off_in_demo` and `demo_mode_unknown`.

## 0.19.0

### Minor Changes

- a95ab7c: `settings` reads and changes the gateway settings (`isSecondApproverRequired`, whether nobody approves their own server) and lists who changed them; `useSettings` and `useSettingChanges` for React. `IApproval` has `author`, the principal that may not decide the request while a second person is asked for, otherwise `null`. Needs a gateway that answers `author`.

## 0.18.0

### Minor Changes

- 4a24b9d: `IApproval` has `findings`, the suspicious passages of the tool definitions to approve, `null` for a request closed before the gateway checked definitions, and the warning `suspicious_definition`. Approving a request with findings needs a reason. Needs a gateway that answers `findings`.

## 0.17.0

### Minor Changes

- d908b5f: `servers.updateCredentials` takes only the reference of a platform secret (`secret://<folder>/<NAME>`). Breaking: `secret`, `oauth.clientSecret`, `isSecretStored`, `oauth.isClientSecretStored` and the credential mode `stored_secret` are gone.

## 0.16.2

### Patch Changes

- 872f100: The gateway reaches upstream servers that speak a legacy MCP version, 2025-03-26 to 2025-11-25, as the backward compatibility rules of Streamable HTTP 2026-07-28 describe. Every server is asked in 2026-07-28 first. A server that refuses with a `400` that is not an error of 2026-07-28 gets an `initialize` handshake, and the gateway keeps talking to it in a session per tenant, server and credential. Such servers can now be registered, discovered and called through virtual servers; before, their registration failed with `discovery_failed`. `createServer` describes the supported versions.

## 0.16.1

### Patch Changes

- 6cfe78b: The descriptions of `createGateway` and `receivePlatformEvent` say that the gateway provisions itself when the platform enables it.

## 0.16.0

### Minor Changes

- 75ef9b8: New: `credentialModes.list()` and the hook `useCredentialModes` read `GET /v1/credential-modes`, the credential modes the installation offers. BREAKING: a secret reference is `vault://` only; the gateway no longer accepts `azkv://`.

## 0.15.0

### Minor Changes

- 47ae0aa: BREAKING: `credentialMode` of a server and `mode` of its credentials no longer include `dynamic_secret`; the gateway has no dynamic secrets any more.

## 0.14.0

### Minor Changes

- 821014f: BREAKING: the SDK reads the API with `@fundusstack/api-client` 0.5 and re-exports its types under their new names: `ApiError` → `IApiError`, `ApiErrorObject` → `IApiErrorObject`, `FetchFunction` → `IFetchFunction`, `ListOperations` → `IListOperations`, `ModuleFetchTransport` → `IModuleFetchTransport`, `RequestOptions` → `IRequestSettings`, `ResourcePage` → `IResourcePage`, `SortedListInput` → `ISortedListSelection`. The old names are gone.

  - Every resource is read with a zod schema of what the SDK checks; the same answers are accepted and refused as before, and attributes the SDK's types do not name are no longer passed on.
  - A token function that throws one of core's codes `break_glass_user_required` or `identity_provider_required` now fails with that code instead of `unauthenticated`.

## 0.13.0

### Minor Changes

- 979d7b2: BREAKING: the SDK depends on `@fundusstack/core` 0.11 instead of 0.9, so the `IResult` and error codes it returns are those of core 0.11. It still reads the API with `@fundusstack/api-client` 0.3; a token function that throws one of core's two new codes (`break_glass_user_required`, `identity_provider_required`) fails as `unauthenticated`.

## 0.12.1

### Patch Changes

- 577822b: The resource readers and validators are split into smaller functions, and the exports carry explicit types for `isolatedDeclarations`. The exported names and types are unchanged.

## 0.12.0

### Minor Changes

- 8053d0e: BREAKING: the boolean attributes and filters follow the names of the code style (a question with `is`, `has`, `can` or `should`), as the gateway's API now answers them. Needs a gateway with the renamed API.

  - `IServer.observed` → `isObserved`; `servers.update(id, { isObserved })`
  - `IServerCredentials.secretStored` → `isSecretStored`, `oauth.clientSecretStored` → `oauth.isClientSecretStored`
  - `IPermissionSubject.includeSubteams` → `shouldIncludeSubteams`
  - `IApproval` decisions: `byRequester` → `isByRequester`
  - `IAuditRecord.upstreamError` → `isUpstreamError`
  - `IToolPermissionCheck`: `allowed` → `isAllowed`, `call` → `canCall`, `granted` → `isGranted`, `available` → `isAvailable`, `admitted` → `isAdmitted`
  - `IVirtualServer` tools: `available` → `isAvailable`
  - Catalog tools: `usable` → `isUsable`; `ICatalogFilter.usable` → `isUsable` (`filter[isUsable]`)
  - `IWouldBeDenialsSummary.truncated` → `hasMoreGroups`
  - `IDenialsOverview.truncated` → `hasMoreServers` and `hasMoreTools`; `IUsageOverview.truncated` → `hasMoreServers` and `hasMoreVirtualServers`

## 0.11.0

### Minor Changes

- d9bd9dd: BREAKING: the exported types follow the names of the code style. Every type carries the prefix `I` (`Server` → `IServer`, `McpGatewayClient` → `IMcpGatewayClient`, …), and arguments interfaces are named after their function:

  - `ApplyRecommendedPermissionsOptions` → `IApplyRecommendedPermissionsArgs`
  - `ApprovalDecisionOptions` → `IApproveApprovalArgs`
  - `ApprovalRejectionOptions` → `IRejectApprovalArgs`
  - `AuditExportInput` → `IExportAuditRecordsArgs`
  - `CreateConnectionAuthorizationOptions` → `ICreateConnectionAuthorizationArgs`
  - `CreateGatewayOptions` → `ICreateGatewayArgs`
  - `CreateKillSwitchOptions` → `ICreateKillSwitchArgs`
  - `CreatePermissionOptions` → `ICreatePermissionArgs`
  - `CreateReidentificationOptions` → `ICreateReidentificationArgs`
  - `CreateServerOptions` → `ICreateServerArgs`
  - `CreateVirtualServerOptions` → `ICreateVirtualServerArgs`
  - `DeleteConnectionOptions` → `IDeleteConnectionArgs`
  - `DeletePermissionOptions` → `IDeletePermissionArgs`
  - `McpGatewayClientInput` → `ICreateMcpGatewayClientArgs`
  - `McpGatewayClientProviderProps` → `IMcpGatewayClientProviderProps`
  - `ReidentificationDecisionOptions` → `IReidentificationDecisionReason`
  - `ServerWriteOptions` → `IServerWrite`
  - `VirtualServerWriteOptions` → `IVirtualServerWrite`
  - `ToolListInput` → `IToolListSelection`

  `templates.list` returns a `readonly ITemplate[]` and `IServerOAuthChanges.scopes` is a `readonly string[]`. `auditRecords.exportRecords` with a blank `filter.from` fails with `bad_request` instead of sending no `filter[from]`. The responses are checked as before, by type guards instead of casts.

## 0.10.1

### Patch Changes

- 4df4d5e: The description of `receivePlatformEvent` in the generated types names `platform.tenant.updated`, `platform.product.enabled` and `platform.product.disabled`, which pause and resume a tenant's definition checks.

## 0.10.0

### Minor Changes

- f976958: BREAKING: the published files moved. The subpath `./react` is now built to `dist/react.js` and `dist/react.d.ts` instead of `dist/react/index.*`, and the chunks in `dist/` have new names, so a direct import of a file in `dist/` breaks. Imports by the package's subpaths (`@fundusstack/mcp-gateway-sdk` and `@fundusstack/mcp-gateway-sdk/react`) and the exports' names and behaviour do not change. The sources are sorted into the folders of the code style (`services/`, `hooks/`, `providers/`, `errors/`, `interfaces/`, `generated/`), `src/react.ts` is the entry file of `./react`, and the package tests moved to `test/`, import the package by its name and mock the network with MSW.

## 0.9.0

### Minor Changes

- 8f08fc2: The generated types name health and version at `/api/mcp-gateway/v1/health/live`, `…/health/ready` and
  `/api/mcp-gateway/v1/version`, answered as JSON:API.

## 0.8.1

### Patch Changes

- 536b4b8: Re-identifying and connecting an account are rights only people hold, enforced by the platform (FUN-272): the manifest marks `mcp-gateway.reidentify_audit` and the new `mcp-gateway.connect_accounts` with `isPeopleOnly`, and the gateway no longer compares the kind of principal. A service account, which can hold neither, gets `403` `permission_missing` instead of `person_required` or `connection_needs_user`. Starting and completing a connection now need `mcp-gateway.connect_accounts` besides `mcp-gateway.use`: give it to the people who connect their own accounts (for example through the role `member`). `permissions.connectAccounts` names it.

## 0.8.0

### Minor Changes

- 95b60c2: The SDK returns results instead of throwing (FUN-261 part E), on `@fundusstack/api-client` 0.3. Every resource method returns an `IResult` of `@fundusstack/core` whose error is an `ApiError` (`code`, `detail`, `status`, `errors`, `retryAfter`); `list()` yields one result per item, and `collect(list())` gives them all or the error. `bearerToken` returns the transport as a result (`bad_request` for an empty token), and a token function that throws fails the request with `unauthenticated`. A refused tenant URL no longer throws when the client is created: every request of that client fails with `bad_request` (or `forbidden` for another origin than a module's page), and so does a request for another origin. The React hooks unwrap the results inside their query functions; `valueOrThrow` (from `@fundusstack/mcp-gateway-sdk/react`) does the same for your own `queryFn` and `mutationFn`, throwing an `Error` whose `cause` is the `ApiError`, and `apiErrorOf(query.error)` reads it back. A hook without a `McpGatewayClientProvider` fails its query with `internal` instead of throwing while it renders.

  The console reads refusals from the `ApiError`, with the same messages and field pointers. The gateway's client for upstream MCP servers reports failures as results with the same upstream codes, statuses and details; the MCP endpoint answers as before.

## 0.7.1

### Patch Changes

- 9085a12: Builds on `@fundusstack/core` 0.9, whose error code registry answers `reidentification_not_approved` with `409`, `secret_provider_missing` with `422` and `oauth_url_forbidden` with `502`, as the gateway documents them.

## 0.7.0

### Minor Changes

- 253af57: The audit log tells MCP clients apart by a pseudonymous label (FUN-187). Every client of a tenant gets a stable label, `Client 1`, `Client 2`, …, in the order it first appeared (table `audit_client`; the migration numbers the clients of the records written so far). Audit records carry it as `client` in the list, the detail and the JSON export, the list and the export filter by it with `filter[client]`, and the OCSF export names it as `src_endpoint.name` (`none` without a client) instead of the constant `mcp-client`. The client's id and registered name stay hidden: the reveal of a re-identification answers the label with them (`meta.identity.clients[].client`). The SDK types and checks `client` and filters by it; the console shows the client in the table and the details and filters by its label.

## 0.6.2

### Patch Changes

- 3eb5698: `bearerToken` and the OpenAPI types describe the tokens of automation as access tokens of service accounts and OAuth clients; the platform has no personal access tokens.

## 0.6.1

### Patch Changes

- b813449: The OpenAPI types document the ids of users, service accounts and teams as UUIDs (`Format: uuid`), as the platform issues them.

## 0.6.0

### Minor Changes

- d5c826b: A pre-registered OAuth client's secret can be stored in the gateway instead of referenced in a vault: `PATCH /v1/servers/{id}/credentials` takes `oauth.clientSecret` (with `issuer` and `clientId`, instead of `clientSecretReference`). The gateway encrypts it with the data key of the tenant, bound to the tenant, issuer and client id, and never answers it; `oauth.clientSecretStored` says whether one is stored. Without `keyManagement` the gateway answers `409` `secret_storage_unavailable`. A new OAuth configuration without the secret removes it. The SDK sends `clientSecret` in `ServerOAuthChanges` and reads `clientSecretStored`, `false` from a gateway that answers none.

## 0.5.1

### Patch Changes

- cf8b6d3: **Breaking for installations without `keyManagement`:** people's OAuth tokens and the secrets of clients the gateway registers are encrypted with the data key of their tenant, like every stored secret, so connecting an account needs `keyManagement` (the Compose bundle and the chart configure it). Without it, `POST /v1/connection-authorizations` answers `409` `connections_unavailable` saying so.

  `connections.encryptionKeys` is deprecated: it only decrypts tokens from before data keys. Every start moves them and the registered clients' secrets to the tenant's data key with the same binding and logs `connections moved to data keys`; nobody has to connect again. Remove the key ring once a start moves nothing. A database migration lets the start read which tenants have connections.

  The SDK's generated types carry the new description of `connections_unavailable`.

## 0.5.0

### Minor Changes

- ad651cd: **Breaking:** the SDK builds on `@fundusstack/api-client` 0.2 and `@fundusstack/core` 0.5 from npm instead of `@funduslabs/api-client` and `@funduslabs/core` from GitHub Packages. Its errors are `FundusError`s of `@fundusstack/core`: check them with `isFundusError` of `@fundusstack/core` 0.5, or by `code` and `status`. The resources and their methods are unchanged.

## 0.4.1

### Patch Changes

- 068be0e: The manifest at `/.well-known/fundus-manifest` no longer has `version`, `module`, `navigation` or `slots`: the platform loads the console's pages and navigation from its module configuration. The image serves the console's build below `/module/` instead of `/module/<version>/`, so the platform's module address of the gateway is `<gateway origin>/module`. The types of `getManifest` in the SDK follow.
- e91e5bd: The descriptions of `getEarlierManifest` and of a JSON-RPC error's `code` no longer point to exports of `@fundusstack/mcp-gateway-contracts` that are gone.

## 0.4.0

### Minor Changes

- 765c689: `servers.updateCredentials` stores the secret of a `stored_secret` server (`{ secret, injection }`, `{ secret: null }` removes it), and `ServerCredentials` has `secretStored`. An answer of a gateway without stored secrets reads as `secretStored: false`.

### Patch Changes

- 2734258: The documentation and the generated types name the events `mcp-gateway.<resource>.<event>`, such as `mcp-gateway.audit_records.exported`.

## 0.3.2

### Patch Changes

- e6c3ada: The OpenAPI types have the operation `getManifest` at `/.well-known/fundus-manifest` and `getEarlierManifest` at `/fundus-manifest.json`, and the documentation names the permissions `mcp-gateway.<name>`. The client's methods do not change.

## 0.3.1

### Patch Changes

- df981ea: The OpenAPI types are generated with `@typescript/typescript6` in place of a pnpm hook that gave `openapi-typescript` its own TypeScript 5. The generated types are unchanged.

## 0.3.0

### Minor Changes

- 05c0fc8: Bring the operation IDs and the contract values of the HTTP API in line with § 8.3 and § 8.5. **Breaking:** the operations that create or delete are named `create…` and `delete…` (`createServer`, `deleteServer`, `createPermission`, `deletePermission`, `createKillSwitch`, `createGateway`, `createReidentification`, `deleteConnection`, `createConnectionAuthorization`), and `checkToolPermission` is `getToolPermissionCheck`; the SDK methods follow: `servers.create` and `servers.delete`, `permissions.create` and `permissions.delete`, `killSwitches.create`, `gateway.create`, `reidentifications.create`, `connections.create` and `connections.delete`, with the option types `CreateServerOptions`, `CreatePermissionOptions`, `DeletePermissionOptions`, `CreateKillSwitchOptions`, `CreateGatewayOptions` and `CreateConnectionAuthorizationOptions`. Every operation declares exactly one `x-fundus-permission` (`mcp-gateway.<name>` or `mcp_gateway/server#manage`), and the MCP endpoint, the manifest, the receiver of platform events, the audit export and the browser callback of a connection declare their `x-fundus-protocol`. Reading servers and approvals, changing a server and the pending and stopped overviews now check `mcp-gateway.use` as well, and `openapi:check` fails on an operation out of shape.
- 3fb5000: Every operation lies below `/api/mcp-gateway/v1/` or `/.well-known/` (§ 8.2), in the service as at the tenant origin. A request the proxy of `fundus-platform` 0.2 forwards without the prefix (`/v1/…`) gets it back before routing, so both that platform and `service-gateway` reach the same routes. **Breaking:** the MCP endpoint is `/api/mcp-gateway/v1/mcp/{id}` (the virtual server's slug; the manifest's `oauthResources` is `/v1/mcp/{id}`), and the platform delivers its events to `/api/mcp-gateway/v1/webhooks/platform`. The service publishes its OpenAPI document at `/.well-known/fundus-openapi/v1`. The SDK calls the full paths against the tenant origin. `openapi:check` also fails on a path outside the prefix and on a path parameter other than `{id}` or `{<type>Id}`; health, version and the manifest stay at their paths until FUN-250 and FUN-181 move the stack's contract.
- eee6740: Apply the reading and writing rules of § 8.9 and § 8.10 to every operation. Every `GET` accepts `fields[<type>]` for the type it returns. `listTemplates`, `listRecommendedPermissions` and `listWouldBeDenials` are paged with `page[size]` (50, at most 200), `page[after]` and `page[before]`; the SDK reads every page. `GET /v1/connections/{id}` (`getConnection`) returns a connection with its `ETag`, and `POST /v1/reidentifications` takes an `Idempotency-Key` (the SDK's `reidentifications.create(request, { idempotencyKey })`), checking the caller's permissions before a replay. **Breaking:** `DELETE /v1/connections/{id}` requires `If-Match` (`428` without, `412` for a connection that changed), so `connections.delete(id, { ifMatch })` takes the `etag` of the new `connections.get(id)`; `POST /v1/servers/{id}/apply-recommended-permissions` answers `200` with the server instead of `204`, and `servers.applyRecommendedPermissions` returns it. `openapi:check` also fails on a `GET` without `fields[…]`, a list without paging, a `PATCH` or `DELETE` without `If-Match` and a creating `POST` without `Idempotency-Key`.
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

- 701676d: The console's catalog for business users: search the virtual servers and tools you can use (the others on request, each with why not and the next step), descriptions in English and German, connect your own account where a tool needs it, and set up Claude, Cursor, VS Code or any other MCP client with an install link or a copyable command and configuration. Each catalog tool now names its server (`serverId`), so a personal connection can be started from the catalog. The SDK's catalog now requires `serverId`: use it with a gateway of this release or later.
- 2c6f6ca: The service answers the console's question cards with aggregates under `/v1/overview` (denials, usage, pending, stopped); the SDK adds the `overview` resource and its hooks (`useDenialsOverview`, `useUsageOverview`, `usePendingOverview`, `useStoppedOverview`) for the aggregates of the console's overview (FUN-115).
- d214625: Add the `approvals` resource: `list`, `page` and `get` of the tenant's approval requests (`Approval`, with its `subject`, `snapshot`, `warnings` and `decisions`), and `approve(id, { reason? })` and `reject(id, { reason })`; React hooks `useApprovals` and `useApproval`. A server's status can be `approved`, `rejected` and `blocked`, and `servers.update(id, { status: "blocked" | "approved" }, { ifMatch })` blocks and unblocks it.
- 2772dda: Add the `auditRecords` resource: `list`, `page` and `get` of the tenant's audit records with the explanation of each decision, and `exportRecords`, which streams a time range as JSON lines or OCSF events; React hooks `useAuditRecords` and `useAuditRecord`.
- cf033ef: Add the `catalog` resource: `list`, `page` and `get` of the catalog's virtual servers with each tool's descriptions, `usable`, `reason` and `connection`; React hooks `useCatalogVirtualServers` and `useCatalogVirtualServer`. Templates carry `toolDescriptions`.
- 360ab58: Add `catalog.clientSetup(id)` and the React hook `useClientSetup(id)`: the MCP URL of a virtual server and the configuration, command and install link of Claude, Cursor, VS Code and other MCP clients. An answer whose MCP URL is not at the tenant origin, or whose install link opens another application, is refused.
- 73bda30: Add `connections.authorize(serverId)` (`POST /v1/connection-authorizations`) to start connecting the caller's account to the target system of an `oauth_per_person` server, and the OAuth configuration of such a server to `servers.credentials` and `servers.updateCredentials` (`{ oauth: { issuer?, clientId?, clientSecretReference?, tokenEndpointAuthMethod?, scopes? } | null }`, `oauth.redirectUri` to register).
- ffafefb: Add the `gateway` resource: `gateway.provision({ idempotencyKey? })` provisions the gateway of the caller's tenant (`POST /v1/gateway`) and returns it (`Gateway`: `id`, the tenant id, and `createdAt`).
- eedfc9d: Add the `killSwitches` resource: `list`, `page`, `trigger`, `get` and `release` of the tenant's kill switches on servers, tools and persons, with who triggered and released them, when and why; React hooks `useKillSwitches` and `useKillSwitch`.
- d309870: Add "My connections" to `connections`: `list`/`page` (`GET /v1/connections`, `filter` `{ server? }`, sort `connectedAt`) and `revoke(id)` (`DELETE /v1/connections/{id}`), the `Connection` and `ConnectionFilter` types and the hook `useConnections`.
- 489e6d5: Add observe mode: `Server.observed`, `servers.update(id, { observed })`, the `audit` resource with `wouldBeDenials(filter)` (`GET /v1/would-be-denials`), and the React hook `useWouldBeDenials`.
- 72d2386: Add the `permissions` resource: `list`, `page`, `grant`, `get` and `revoke` of the tenant's grants on servers and tools, with the `etag` of a grant for `ifMatch`, and `checkTool` for whether a user or service account may call a tool now and why not; React hooks `usePermissions`, `usePermission` and `useToolPermissionCheck`.
- 7d5b7bb: The OpenAPI types include `receivePlatformEvent` (`POST /webhooks/platform`) and the `PlatformEvent` schema the platform delivers to it.
- 1d25e05: Add the `reidentifications` resource: `list`, `page` and `get` of the tenant's four-eyes re-identifications (`Reidentification`, with its `auditRecordIds` and `decision`, never the identity), `request({ auditRecordIds, reason })`, `approve(id, { reason })`, `reject(id, { reason })` and `reveal(id)`, which returns `{ reidentification, identity }` once; React hooks `useReidentifications` and `useReidentification`.
- 494b52d: Read and configure a server's credential: `servers.credentials` and `servers.updateCredentials` (`GET`/`PATCH /v1/servers/{id}/credentials`, a secret reference and how the credential is sent, never a value) and the hook `useServerCredentials`.
- 491fc8c: Add the `servers` resource: `list`, `page`, `register`, `get`, `update` and `remove` of the tenant's MCP servers, with the `etag` of a server for `ifMatch`, and `tools(id)` for the tools of a server; React hooks `useServers`, `useServer` and `useServerTools`.
- 8eba0a3: Add the `templates` resource (`list`, `get`) for the catalog templates, registering a server from a template (`servers.register({ owner, template: { id, variables } })`, `template` on a server), `servers.recommendedPermissions(id)` (`{ items, etag }`) and `servers.applyRecommendedPermissions(id, grants, { ifMatch, idempotencyKey? })`; React hooks `useTemplates`, `useTemplate` and `useRecommendedPermissions`.
- ad9e035: `Tool` carries its pin: `status` (`pending_approval`, `approved`, `changed`, `rejected`), `definitionHash`, `approvedDefinitionHash` and `approvedAt`. A server's approval `snapshot` lists each tool with its full `definition` and `definitionHash`. An `Approval` can be about a tool (`subjectType: "tools"`), whose `snapshot` holds the diff of its definition (`previous`, `current`, `changedFields`), and its requester or closer can be the gateway itself (`type: "system"`).
- 37112e3: Add the `virtualServers` resource: `list`, `page`, `create`, `get`, `update` and `delete` of the tenant's virtual servers, with the `etag` for `ifMatch` and each selected tool's exposed name and availability; React hooks `useVirtualServers` and `useVirtualServer`.
- b88ce3c: Blocking or unblocking a server takes an optional `reason` (`PATCH /v1/servers/{id}` with `status` and `reason`), which the server keeps as the new attribute `statusReason` until its status changes otherwise. The events carry no reason.

### Patch Changes

- cd343cf: Comments, descriptions of the API and guides no longer cite internal decision records.
- 13d61c5: The generated OpenAPI types include the MCP endpoint `POST /mcp/{virtualServer}` (`callMcp`) and its JSON-RPC schemas; the client has no method for it, since MCP clients speak the protocol themselves.
- 86cd8f2: `Server.observed` no longer says that an observed call is sent as an event: it is recorded in the audit log only.
- 5d1bb01: The generated OpenAPI types document `secret_kind_mismatch` of `PATCH /v1/servers/{id}/credentials` and the readiness checks of the secret providers.
- 2169331: The descriptions of a template's `url.variables` and its OAuth `issuer` say that a fixed issuer may have variables of its own, such as a directory's tenant ID.
- 275fdc5: The generated OpenAPI types describe `tools/call` on the MCP endpoint `callMcp`.
- fd30509: The generated OpenAPI types describe `tools/list` on the MCP endpoint (`callMcp`).
- f6e6651: The gateway checks every permission itself through the platform's authorisation API. `GET /v1/me`, the catalog, connections and connection authorisations check `mcp_gateway.use` instead of relying on the platform proxy, and document `403`. **Breaking:** single reads of approvals, audit records, kill switches, permissions, tool permission checks, servers and their tools, virtual servers and re-identifications, and the approval, rejection and reveal of a re-identification, answer `403` `permission_missing` (`person_required` for a service account on a re-identification) to a caller without their tenant-wide permission, before the resource is looked up, instead of `404`; and the lists and overviews of approvals, audit records (and their export), kill switches, permissions, re-identifications, servers and virtual servers answer `403` `permission_missing` to a caller who holds none of their permissions instead of an empty answer. A client acting for a person may now take part in a re-identification when the person holds the permissions. A kill switch is decided by the SpiceDB check alone: `tools/list` and the catalog hide what `tool#available` denies, a call's outcome is withheld when `tool#admit` no longer holds after the upstream call, and PostgreSQL only tells a refusal as a stop, so a kill switch whose trigger answered `503` stops nothing until the outbox has applied it.

## 0.1.0

### Minor Changes

- 28da50b: Add `@funduslabs/mcp-gateway-sdk`, the client of the gateway API on the JSON:API client core of `@funduslabs/api-client`: `createMcpGatewayClient` with the `moduleFetch` transport for the console and `bearerToken` for automation, types generated from the service's OpenAPI snapshot, JSON:API errors as `FundusError`, `me.get()`, and TanStack Query hooks under `/react` (`McpGatewayClientProvider`, `useMe`, `mcpGatewayQueryKey`).
