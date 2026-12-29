# Gateway API

The resource model and API conventions of `service-gateway`. It applies
the stack-wide rules to the gateway, so that the feature work that adds
operations in parallel names and protects them the same way.

The stack-wide rules, in short (the sources are linked):

- Resources follow JSON:API 1.1 (`application/vnd.api+json`): plural
  kebab-case types, camelCase members, UUIDv7 IDs (`format: uuid`), cursor
  paging (`page[size]`, `page[after]`, `page[before]`), `filter[<field>]`,
  `sort`, `include`, `fields[<type>]` on every `GET` (applied to the written
  document by `operationResponses`, so the `ETag` stays that of the whole
  resource), a strong `ETag` on every resource and `If-Match` on every
  `PATCH` and `DELETE`, `Idempotency-Key` on every creating `POST`, a command
  that answers the resource it addressed, errors as JSON:API `errors` with a code of the error code
  registry of `@fundusstack/platform-sdk/core`, a missing resource or one a per-object permission denies as `404`,
  and a caller without the operation's tenant-wide permission as `403`
  (rule 4).
- A service declares its contract code first: Nitro file routing, zod in
  code, OpenAPI from `defineRouteMeta`, the snapshot `openapi/v1.json`
  checked in CI, one Cucumber feature per operation and, for every
  documented status, a scenario tagged `@operation:<operationId>:<status>`
  (`pnpm tests:missing`).
- The SpiceDB fragment: `apps/service-gateway/src/constants/schemaFragment.ts`.

The OpenAPI document of the running service is the contract. This page is
the plan it is built to; a feature that adds operations updates the
resource table below in the same pull request.

## 1. Paths, hosts and the platform proxy

Clients call the tenant origin with a platform credential. The platform
proxy authenticates it, checks `gateway.use` and forwards the request
with a short-lived product JWT. Every operation lies below
`/api/gateway/v1/` or `/.well-known/` (§ 8.2), at the same path in the
service as at the tenant origin:

| Service path                                          | What                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| `/api/gateway/v1/<resources>`                         | the JSON:API resources of section 3                           |
| `/api/gateway/v1/mcp/{id}`                            | the MCP endpoint of a virtual server, by its slug (section 5) |
| `/api/gateway/v1/webhooks/platform`                   | the receiver of the platform's event deliveries               |
| `/.well-known/fundus-openapi/v1`                      | the committed OpenAPI document, read by the API gateway       |
| `/api/gateway/v1/health/*`, `/api/gateway/v1/version` | health and version, tag `system`, called by probes            |
| `/.well-known/fundus-manifest`                        | the manifest the platform reads                               |

- Route files mirror the path: `src/routes/api/gateway/v1/servers/index.get.ts`,
  `src/routes/api/gateway/v1/servers/[id].patch.ts`,
  `src/routes/api/gateway/v1/mcp/[id].post.ts`.
- The proxy of `fundus-platform` 0.2 still strips `/api/gateway` before
  it forwards. The service gives a path that starts with `/v1/` the prefix
  back before routing (`restoreApiPrefix`), so it works with that platform
  and with `service-proxy` (FUN-127), which forwards the path as sent.
- Health and version stay where the stack's shared contract tests and the
  platform expect them, until FUN-250 moves them below
  `/api/gateway/v1/`. The manifest is served at
  `/.well-known/fundus-manifest` (`getManifest`). `openapi:check` allows
  only these three paths outside the prefix and `/.well-known/`.
- **Operation `servers`.** Every operation states its hosts, host only:
  `https://{tenantHost}` (example `acme.example.com`) for the operations
  below `/api/gateway/v1/`, the internal service address
  `http://{serviceHost}` (example `gateway:3000`) for health, version
  and the OpenAPI document.
- **Two boundaries.** The platform proxy answers some requests itself,
  before the gateway sees them: `401` (with the OAuth challenge on the MCP
  path, as the platform's error document), `403` without `gateway.use`,
  `404` for an unknown or inactive tenant host and while the gateway is
  disabled for the tenant, `429` for rate limits, and `502`, `503` or `504` when the gateway cannot be
  reached or does not answer in time. Those responses are the platform's
  and documented there. The `401` of the MCP endpoint in this document is
  the service's own, as a JSON-RPC error, for a missing or invalid product
  JWT. Everything in this document is
  what the gateway service answers. Inside the service the tenant is the
  `tenantId` of the verified product JWT, not the host, so the
  service has no "host does not serve the operation" `404`.
- Nitro also serves the generated document at `/_openapi.json`; the
  committed snapshot is `apps/service-gateway/openapi/v1.json`, which
  `/.well-known/fundus-openapi/v1` serves.

## 2. Document-wide parts

These go into `nitro.config.ts` and `$global` once, with the service
skeleton (FUN-60).

**`openAPI.meta`.** Title `Fundus Gateway API`, version `1.0.0`, and
this description:

> The API of the Fundus Gateway: servers, their tools and prompts,
> virtual servers, approvals, permissions, kill switches, connections and
> the audit log. JSON:API 1.1 except the MCP endpoint
> `/api/gateway/v1/mcp/{id}`, which speaks MCP 2026-07-28 over Streamable HTTP;
> its errors after the request reached the gateway are JSON-RPC errors.
> Every request reaches the gateway through the platform proxy, which
> authenticates the caller's platform credential, may answer `401`, `403`,
> `404` and `429` itself, and forwards a product JWT; the tenant is the one
> in that token. SpiceDB decides access through the platform's
> authorisation API: a missing resource or one a per-object permission
> denies is a `404`, a caller without the operation's tenant-wide
> permission gets `403` (rule 4). A `400`
> `invalid_request` lists one error object per problem, with
> `source.parameter`, `source.header` or `source.pointer`. Statuses every
> operation can answer are not repeated per operation: `405` for another
> method of a known path, `406` when `Accept` rules out the response media
> type, `413` `request_too_large` for a body over 1 MiB, `415` for a request
> body of another media type, `503`
> `platform_unavailable` for an operation that needs a product JWT while
> the platform's signing keys cannot be read, and, for requests with
> `Idempotency-Key`, `409` `idempotency_key_in_use` while the first request
> runs and `422` `idempotency_key_reused` for a key used with another
> request.

`503` is in the list because every authenticated operation answers it
the same way, from the product authentication of `@fundusstack/server-sdk/http`;
`flows/productAuthentication.feature` proves it once. `400` is not in that
shared list: every operation that takes input
documents its `400` and proves it.

**Security schemes.** The document describes the public API, so operations
name the credentials callers present at the tenant origin, with the
platform's scheme names:

- `bearerToken` (`http`, `bearer`): an access token the platform issued
  for the gateway to a service account (client credentials) or an OAuth
  client acting for a person (the MCP sign-in of the README); automation
  runs as a service account;
- `sessionCookie` (`apiKey` in the cookie `fundus_session`): the session
  of a person signed in to the console on the tenant origin;
- `oauth` (`oauth2`, authorization code with PKCE): the platform's
  authorization server, through which MCP clients obtain that token.

Every operation under `/v1` states
`security: [{ bearerToken: [] }, { sessionCookie: [] }]`, the
MCP endpoint `[{ bearerToken: [] }, { oauth: [] }, { sessionCookie: [] }]`, and each documents
`401`. Health and version state `security: []`.

Behind the proxy, the service accepts only the platform's product JWT
(`aud: gateway`), verified against the platform's JWKS by the
authentication route middleware. A platform credential sent to the service
directly, or a product JWT replayed at the tenant origin, is a `401`. The
service's `401` is what the features prove, since they call the service
directly with the fake platform.

**Shared components.** Follow the platform: the JSON:API runtime (documents,
paging, `ETag`, `Idempotency-Key`, errors and the `errorHandler`) comes from
the stack's server package; the OpenAPI literals for them (`Error`,
`ErrorDocument`, paging parameters, `ETag`, `IfMatch`, `IdempotencyKey`) are
declared once in `apps/service-gateway/openapi/components.json`, which a
middleware adds to `/_openapi.json`, as `service-platform` does. Gateway
schemas follow the platform's names per resource type: `<Type>Attributes`,
`<Type>`, `<Type>Document`, `<Type>ListDocument`, `<Type>CreateDocument`,
`<Type>UpdateDocument` (`Servers`, `VirtualServersDocument`, …). A schema
used by more than one module is declared once there too. The server
package is `@fundusstack/server-sdk/http`.

**Extensions** on every operation:

- `x-fundus-permission`: exactly one value of § 8.5 (3) of the HTTP API
  policy, which the service checks first: a tenant-wide permission
  (`gateway.manage_servers`, checked as `tenant#gateway_manage_servers`)
  or a per-object permission named by the path parameter `{id}`
  (`gateway/server#manage`). A further rule the operation applies
  after it (another permission it requires too, only the caller's own
  connections, not the requester) is stated in its `description`.
- `x-fundus-protocol`: only on an operation that implements a protocol of
  § 8.3 (2): the MCP endpoint, the manifest, the receiver of platform
  events, the export of the audit log as NDJSON and the browser callback
  of a connection.
- `x-fundus-events`: the full event types the operation can emit
  (`gateway.server.registered`).

## 3. Resources

Tags are the first OpenAPI tag of an operation and the folder of its
features (`features/<tag>/<operationId>.feature`). Every resource of the
gateway has a UUIDv7 as its ID (component `Id`); a reference to a tenant,
user, team or service account carries the platform's ID (`PlatformId`).
Permissions are those of
`gateway-sdk/contracts`, without the `gateway.` prefix in the table; older ticket
names such as `server_manage` mean the names below.

| Tag                 | Resource type(s)                                                                 | Base path                                                                                                                                            | Read                                                                                                                                                                                                                                                                                             | Write                                                                                                                                                                                 | Events (prefix `gateway.`)                                                                                                                                                                                                  | Work                   |
| ------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `gateway`           | `gateways`                                                                       | `/v1/gateway`                                                                                                                                        | none                                                                                                                                                                                                                                                                                             | `manage_servers`                                                                                                                                                                      | `gateway_provisioned`                                                                                                                                                                                                       | FUN-65                 |
| `servers`           | `servers`, `server-credentials`                                                  | `/v1/servers`, `/v1/servers/{id}/credentials`                                                                                                        | `manage_servers`, `approve_servers`, `use_kill_switch`; credentials: `server#manage`                                                                                                                                                                                                             | register: `manage_servers`; change, remove, credentials: `server#manage`; block, unblock (with a `reason` kept as `statusReason`), observe mode: `approve_servers` (`server#approve`) | `server_registered`, `server_updated`, `server_credentials_changed`, `server_removed`, `server_blocked`, `server_unblocked`, `server_observe_mode_changed`, …                                                               | FUN-68, FUN-77, FUN-79 |
| `tools`             | `tools`, `prompts`                                                               | `/v1/servers/{id}/tools`, `/v1/servers/{id}/prompts`, `/v1/tools/{id}`, `/v1/prompts/{id}`                                                           | `manage_servers`, `approve_servers`, `use_kill_switch`                                                                                                                                                                                                                                           | `manage_servers` (`server#manage`)                                                                                                                                                    | `tool_definition_changed`, `prompt_definition_changed`                                                                                                                                                                      | FUN-68, FUN-72         |
| `approvals`         | `approvals`                                                                      | `/v1/approvals`                                                                                                                                      | `manage_servers`, `approve_servers`                                                                                                                                                                                                                                                              | `approve_servers` (`server#approve`)                                                                                                                                                  | `server_approved`, `server_rejected`, `tool_approved`, `prompt_approved`, …                                                                                                                                                 | FUN-69, FUN-72         |
| `virtual-servers`   | `virtual-servers`                                                                | `/v1/virtual-servers`                                                                                                                                | `manage_servers`                                                                                                                                                                                                                                                                                 | `manage_servers`                                                                                                                                                                      | `virtual_server_created`, `virtual_server_updated`, `virtual_server_deleted`                                                                                                                                                | FUN-70                 |
| `permissions`       | `permissions`, `tool-permission-checks`                                          | `/v1/permissions`, `/v1/tools/{id}/permission-check`                                                                                                 | `manage_servers`                                                                                                                                                                                                                                                                                 | `manage_servers` (`server#manage`)                                                                                                                                                    | `permission_granted`, `permission_revoked`                                                                                                                                                                                  | FUN-71                 |
| `kill-switches`     | `kill-switches`                                                                  | `/v1/kill-switches`                                                                                                                                  | `use_kill_switch`                                                                                                                                                                                                                                                                                | `use_kill_switch` (`server#stop`, `gateway#stop`)                                                                                                                                     | `kill_switch_triggered`, `kill_switch_released`                                                                                                                                                                             | FUN-80                 |
| `connections`       | `connections`, `connection-authorizations`                                       | `/v1/connections`, `/v1/connection-authorizations`, `/v1/connection-authorizations/callback/{serverId}`                                              | `use`, own connections only                                                                                                                                                                                                                                                                      | `use`, own connections only; start: `approved` servers, or any but `rejected` for the server's registrant                                                                             | `connection_created`, `connection_revoked`                                                                                                                                                                                  | FUN-82, FUN-109        |
| `audit`             | `audit-records`, `would-be-denials`, `tool-call-totals`                          | `/v1/audit-records`, `/v1/audit-records/export`, `/v1/would-be-denials`, `/v1/gateways/{id}/count-tool-calls`                                        | `read_audit`                                                                                                                                                                                                                                                                                     | `tool-call-totals`: `count_tool_calls` of the tenant's gateway, only for services (rule 14)                                                                                           | `audit_records_exported`, `audit_records_expired`                                                                                                                                                                           | FUN-83, FUN-79         |
| `reidentifications` | `reidentifications`                                                              | `/v1/reidentifications`                                                                                                                              | `reidentify_audit` and `read_audit`, a person                                                                                                                                                                                                                                                    | `reidentify_audit` and `read_audit`, a person, four eyes                                                                                                                              | `reidentification_requested`, …, `pseudonym_reidentified`                                                                                                                                                                   | FUN-84                 |
| `templates`         | `templates`, `recommended-permissions`                                           | `/v1/templates`, `/v1/servers/{id}/recommended-permissions`                                                                                          | `manage_servers` (`server#manage` for a server's recommendations)                                                                                                                                                                                                                                | apply recommendations: `manage_servers` (`server#manage`); templates are data shipped with the product                                                                                | `permission_granted` (applying recommendations)                                                                                                                                                                             | FUN-85                 |
| `catalog`           | `catalog-virtual-servers`, `client-setups`                                       | `/v1/catalog/virtual-servers`, `/v1/catalog/virtual-servers/{id}/client-setup`                                                                       | `use`; see rule 6                                                                                                                                                                                                                                                                                | none                                                                                                                                                                                  | none                                                                                                                                                                                                                        | FUN-114, FUN-88        |
| `overview`          | `denials-overviews`, `usage-overviews`, `pending-overviews`, `stopped-overviews` | `/v1/overview/denials`, `/v1/overview/usage`, `/v1/overview/pending`, `/v1/overview/stopped`                                                         | denials, usage: `read_audit` (`403` without); pending: `approve_servers` for approvals, `reidentify_audit` and `read_audit` (a person) for re-identifications; stopped: `use_kill_switch` for kill switches, any console permission for blocked servers; a part without its permission is `null` | none                                                                                                                                                                                  | none                                                                                                                                                                                                                        | FUN-115                |
| `settings`          | `settings`, `setting-changes`                                                    | `/v1/settings`, `/v1/setting-changes`                                                                                                                | `manage_settings`, `read_audit`                                                                                                                                                                                                                                                                  | `manage_settings` only                                                                                                                                                                |
| `mcp`               | none (protocol)                                                                  | `/v1/mcp/{id}`                                                                                                                                       | `use`; per item `tool#call`                                                                                                                                                                                                                                                                      | per item `tool#call`                                                                                                                                                                  | none                                                                                                                                                                                                                        | FUN-73                 |
| `me`                | `callers`, `tours`                                                               | `/v1/me`, `/v1/me/tour`                                                                                                                              | `use`, the caller's own identity only                                                                                                                                                                                                                                                            | `use`, a person, their own tour only                                                                                                                                                  | `tour_started`, `tour_step_reached`, `tour_tool_called`, `tour_left`, `tour_finished`                                                                                                                                       | FUN-60, FUN-387        |
| `system`            | none                                                                             | `/v1/health/live`, `/v1/health/ready`, `/v1/version`, `/.well-known/fundus-manifest`, `/.well-known/fundus-openapi/v1`, `POST /v1/webhooks/platform` | public; the webhook: Standard Webhooks signature                                                                                                                                                                                                                                                 | none                                                                                                                                                                                  | `receivePlatformEvent`: `platform.user.deleted`, `platform.user.deactivated`, `platform.tenant.updated`, `platform.tenant.purge_due`, `platform.product.enabled`, `platform.product.disabled`, `platform.product.purge_due` | FUN-60, FUN-89         |

A list of several permissions in "Read" means any one of them. `use` is
`gateway.use`, which every request needs; the console permissions do
not include it.

Rules that hold across the table:

1. **Tenant scope.** Every record carries `tenantId`, every repository
   filters by it, and a resource of another tenant is a `404`, never a
   `403`. The two-tenant feature covers every operation.
2. **State changes are attributes** (`PATCH`), commands are
   `POST /<resources>/{id}/<verb>` and return the resource (conventions).
   Each state change emits exactly one event in the plain envelope
   (`id`, `type`, `tenantId`, `occurredAt`, `actor`, `data`, `audience`;
   the type `gateway.<resource>.<event>`) in the transaction that
   makes it, together with its SpiceDB writes in the outbox.
   fundus-platform 0.2 receives it under its earlier type,
   `gateway.<resource>_<event>`, until the move to platform 0.7.
3. **Access is not decided in the API layer.** Route middleware
   authenticates; services check the permission through the platform's
   authorisation API (`@fundusstack/platform-sdk`): the per-object permission where the
   fragment has one, the tenant-wide permission where it has none (reads,
   virtual servers, which are no SpiceDB object). Lists are filtered the
   same way, never returned unfiltered.
4. **Administrative reads by duty.** `gateway.use` alone reveals no
   administrative configuration. Servers, tools and prompts are readable
   with any console permission, because approving and stopping need the
   target; approvals with `manage_servers` or `approve_servers`; virtual
   servers, permissions and templates with `manage_servers` only; a
   server's credential configuration only with `server#manage`, since its
   reference says which secret of the platform it uses. A caller who
   holds none of the permissions an operation names is refused with `403`
   `permission_missing`, lists, overviews, single reads and the approval,
   rejection and reveal of a re-identification included (policy § 9.8 (7));
   these check it before they look the resource up,
   so the answer says nothing about whether the id exists, and only a
   resource that is missing or of another tenant is `404`. A caller who
   holds one gets the items or parts it covers, and an overview part the
   caller may not read is `null`. These
   reads never contain secret values (rule 5). This is the restrictive
   choice and can be revisited, by amending this page, when the console
   needs more.
5. **Secrets never leave the gateway.** Credential configuration holds
   secret references only; resolved values, tokens and refresh tokens are
   never in responses, events, logs or exports. A credential the gateway
   issues and shows once goes into `meta.credential` of the response (policy § 8.10 (7)); it issues none today.
6. **Catalog visibility.** The catalog is where a
   refused MCP call links to, so it shows the approved, not stopped tools
   and prompts of the tenant's virtual servers to every holder of
   `gateway.use`, with names and descriptions, and per item whether the
   caller can use it now and, if not, why (missing permission, awaiting
   approval, server unavailable). "Usable" applies the same checks as the
   proxy: the server's PostgreSQL approval state and serving
   state first, then `tool#admit` (only while the server is observed in
   PostgreSQL too, `tool#call` otherwise) or `prompt#get`. Resources are shown per
   server with `server#read_resources`, so a refused resource read or
   completion links to its server's catalog entry. It never shows grants of other people, credential
   configuration or the audit. FUN-114's "only the tools the caller may
   call" is replaced by this (it remains as `filter[isUsable]=true`).
   A tool stopped by a kill switch, on its own or with its server, is left
   out. `tools/list` on the
   MCP endpoint stays filtered.
7. **Mapping to the access model.** Permissions (FUN-71) are relationships
   in SpiceDB shown as resources: creating one grants, deleting one revokes.
   Kill switches (FUN-80) are resources with a scope (`server`, `tool`,
   `person`, later `prompt`) and a reason; releasing is the
   command `POST /v1/kill-switches/{id}/release` with a reason, and the kill
   switch stays as the record of a past stop. Creating and revoking a
   grant, and triggering and releasing a kill switch, return only after the
   SpiceDB write is applied and its ZedToken stored. Observe mode is an
   attribute of the server (`observed`), changed on its own and only with
   `approve_servers`; it counts only while PostgreSQL and
   SpiceDB both say so, and `GET /v1/would-be-denials` counts what it let
   through.
8. **Four eyes for re-identification.** A re-identification is approved
   only by a different user of the same tenant who holds
   `reidentify_audit` and `read_audit`, compared by user ID; only people
   hold `reidentify_audit` (the platform enforces it), so service
   accounts can neither request, approve nor reveal one (`403`
   `permission_missing`), and the requester cannot approve their own request
   through an account they control. A client acting for a person (`act`)
   may, when that person holds the permissions. Four eyes means two accountable user
   accounts; automation runs as a service account, which can do none of
   the steps. The rest of the workflow is in
   [Data and pseudonymisation](./data-protection.md).
9. **A finding needs a reason.** `openApproval` checks the tool definitions
   of every request with fixed patterns (`approvalCheckOf`), so no path
   opens a request, or approves a server on registration, unchecked. With
   `findings` the request's `policy.decisionReason` is `always`: approving
   without `meta.reason` is `400`. An empty list does not mean that the
   definitions are harmless.
10. **Deferred decisions.** Operation-level details (filters, attributes,
    commands, the exact events of updates and removals) belong to the
    feature that builds them; the event catalogue is in `gateway-sdk/contracts`. A person does not
    read their own audit records: `read_audit` is required for every audit read.
11. **Second person for server approvals.** With
    `isSecondApproverRequired` of `/v1/settings` (per tenant, off by
    default), the `author` of a server can decide neither its approval
    request nor those of its changed tools (`409` `approver_is_requester`):
    the principal that registered it or last set its URL, also when someone
    else configured the credential or the definition check opened the
    request. Every request stores the policy and author it was opened with,
    so changing the rule does not touch open requests. Kill switches,
    blocking and observe mode need no second person. Only
    `manage_settings` changes the rule; no other permission of the gateway
    includes it. Every change is kept with who, when, the old and the new
    value (`/v1/setting-changes`) and emitted as
    `gateway.settings.changed`.
12. **Off in demos.** An operation that connects a system of one's own asks
    for the declared feature by name (`requireFeature`, `DEMO_FEATURES` of
    the contracts): `createServer`, `updateServer` with a new URL and
    `updateServerCredentials` with a configuration to store for
    `connect_servers`, `createConnectionAuthorization` and its callback for
    `connect_accounts`. It asks after the permission check and before
    anything is called or stored, never inside a transaction, since the
    answer comes from the platform: `403` `feature_off_in_demo` in a demo,
    `503` `demo_mode_unknown` without an answer. A new way to a target asks
    too. Reading, removing, approving, granting, the calls and the
    definition checks of the servers that are there never do. No code asks
    whether a tenant is a demo.
13. **A request counts when it is carried out.** The body may arrive long
    after the credential was checked, and a server may take long to answer.
    So an operation checks the permission at the platform after the body was
    read, with the caller's own JWT, and again before it stores a server, its
    credential, its tools or a connection after a call to the target. A
    credential that ended meanwhile, as when a demo that is being filled is
    handed over, changes nothing any more.
14. **Totals for services.** `POST /v1/gateways/{id}/count-tool-calls` answers a service
    how many successful, failed and blocked tool calls the users it names
    made on a finished day (UTC). `gateway/gateway#count_tool_calls` admits
    only a service that the operator installed and the tenant has enabled: it
    is no permission of the manifest, so nobody can grant it to a person, a
    team or a service account of the tenant, and an owner does not hold it.
    A denied caller gets `403`, and any gateway but the tenant's own is `404`. `totals` is `null`, without the reason, when
    fewer than five of the named users made calls, when one of them made more
    than 80 % of the calls, and when the day was answered before for other
    users: a day has one answer, which the same users get again. Only the
    last seven finished days can be asked for. Calls of service accounts do
    not count, and calls still in flight are left out, so ask some minutes
    after midnight. Counting takes about 4 seconds per
    1,000 named users; a request takes at most 10,000.

## 4. Adding an operation

Where a ticket says "spec first in `openapi/v1.yaml`", do this instead:

1. Write the zod schemas in the owning module (`modules/<module>/schemas/`)
   and the route file with its `defineRouteMeta`: `operationId`, the tag
   from section 3, `servers`, `security`, `parameters`, `requestBody`,
   every status the operation answers (including `400` where it takes
   input and `401`), `x-fundus-permission`, `x-fundus-events`.
2. Report every failure as a result (07 Code style § 7.10): services and the
   functions they call return `IResult<…, RequestError>` with `ok` and `err`
   of `@fundusstack/platform-sdk/core`, whose code is one of the registry; the route's
   default export is the only place that throws, with `toHttpError` of the
   failed result. A transaction helper (`withTenantTransaction` and the other
   `with…Transaction`) commits on `ok(…)` and rolls back on `err(…)`; a failed
   query inside it is a `500` `internal` whose `cause` still tells a violated
   key (`isUniqueViolation(error.cause, …)`). A callback a stack interface
   wants rejecting (`readRows`, `DataKeyStore`, `ReadinessCheck`, …) gives
   its result to `rejectedValueOf`.
3. Run the service's `openapi:export` and commit the changed
   `openapi/v1.json`; CI's `openapi:check` fails on any drift and on an
   operation out of shape (`scripts/checkOpenApiShape.ts`: `operationId`
   verb, tag, permission, events, protocol).
4. One feature per operation in `features/<tag>/<operationId>.feature`
   covering every documented status, and the two-tenant feature.
5. Update the table in section 3 when the resource or its permission
   differs from the plan, and add the resource, its hooks and their tests
   to [`gateway-sdk`](../packages/gateway-sdk/README.md); its
   types follow the snapshot (`pnpm openapi:export` regenerates both).

## 5. The MCP endpoint

`POST /api/gateway/v1/mcp/{id}` is the one protocol exception,
`operationId: callMcp`, tag `mcp`. Following Streamable HTTP:

- the request body is exactly one JSON-RPC message, `application/json`;
- the request's `Accept` lists both `application/json` and
  `text/event-stream`;
- a `200` response is either one JSON-RPC message as `application/json`
  or a `text/event-stream`; a `202` (a notification from the client) has
  no body.

- a page of the console may send a message with the person's session, as
  the guided tour does: `service-proxy` refuses it (`403`) unless `Origin`
  is the tenant origin, and from there it is the same call path, recorded
  with the client "Console" (`flows/consoleCalls.feature`).

Statuses `200`, `202`, `400`, `401`, `403`, `404`, `406`, `413`, `415`; errors as
JSON-RPC error objects with the codes of `MCP_ERROR_CODES`
(`apps/service-gateway/src/constants/MCP_ERROR_CODES.ts`)
and `data.reason`;
`x-fundus-permission: gateway.use` with the per-item checks inside the request, `x-fundus-protocol` the MCP specification; `x-fundus-events` empty: a call changes nothing and
is no event, it goes only to the audit log. `GET` and `DELETE` on
the path answer Nitro's `405`. Built: the protocol checks, the virtual
server, `gateway#admitted` and `server/discover` (FUN-73); `tools/list`
(FUN-74); `tools/call` (FUN-75), which always answers
a forwarded call as an event stream. Prompts, resources and completion
join the method table with their own work.
