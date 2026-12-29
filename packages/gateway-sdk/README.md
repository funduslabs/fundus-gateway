# @fundusstack/gateway-sdk

The client of the Fundus Gateway API, for the gateway's console and for
automation:
hand-written and domain-shaped, on types generated with `openapi-typescript`
from the service's OpenAPI snapshot
([`apps/service-gateway/openapi/v1.json`](../../apps/service-gateway/openapi/v1.json)),
requests made with `openapi-fetch`, answers read by the JSON:API client
core of [`@fundusstack/platform-sdk/api`](https://github.com/funduslabs/fundus-stack/tree/main/packages/platform-sdk), as in `@fundusstack/platform-sdk`. Every
method returns an `IResult` of `@fundusstack/platform-sdk/core` whose error is an
`IApiError` (see [Errors](#errors)); nothing throws. This package holds only what is the gateway's: its origin,
transports, resources and hooks.

| Export                               | Purpose                                                                                                                                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createGatewayClient`                | `createGatewayClient({ tenantUrl, transport, fetch? })` → `{ me, gateway, servers, approvals, templates, permissions, killSwitches, virtualServers, catalog, audit, reidentifications, auditRecords, overview }` |
| `moduleFetch`                        | Transport of the console in the browser (from `@fundusstack/platform-sdk/api`)                                                                                                                                   |
| `bearerToken`                        | Transport of automation: an access token the platform issued to a service account or an OAuth client, as a result (`bad_request` for an empty token)                                                             |
| `collect`                            | Every item of `list(input?)` in an array, or the error that ended the list                                                                                                                                       |
| `IApiError`, `IApiErrorObject`       | The error of every result, from `@fundusstack/platform-sdk/api`                                                                                                                                                  |
| `IGatewayTransport`                  | What `transport` takes: an `IModuleFetchTransport` or an `IBearerTokenTransport`                                                                                                                                 |
| `paths`, `components`, `operations`  | The generated OpenAPI types                                                                                                                                                                                      |
| `ICaller`, `IServer`, `IApproval`, … | Domain types of the resources: the `id` and the attributes, flat                                                                                                                                                 |
| `IFetchFunction`, `IRequestSettings` | `fetch` and request options, from `@fundusstack/platform-sdk/api`                                                                                                                                                |

The sub-path `@fundusstack/gateway-sdk/react` holds the TanStack Query
hooks (see [React hooks](#react-hooks)), `/contracts` the events,
permissions and slug of the gateway (see [Contracts](#contracts)) and
`/extension-points` the extension points of its console (see
[Extension points](#extension-points)).

## Transports

Every request goes to the tenant origin, `<tenantUrl>/api/gateway/v1/…`.
The platform proxy authenticates the caller's credential, checks
`gateway.use` and forwards the request with a product JWT
(`.docs/api.md` §1); the gateway never sees the caller's own credential. The
transport is chosen when the client is created.

```ts
import { bearerToken, createGatewayClient, moduleFetch } from "@fundusstack/gateway-sdk";

// The console module in the browser: the platform's fetch carries the session.
const gateway = createGatewayClient({
  tenantUrl: location.origin,
  transport: moduleFetch(platform.fetch),
});

// Automation: an access token of a service account or an OAuth client.
const transport = bearerToken(process.env.FUNDUS_TOKEN ?? "");
if (!transport.isOk) throw new Error(transport.error.detail);
const gateway = createGatewayClient({ tenantUrl: "https://acme.example.com", transport: transport.value });

const me = await gateway.me.get();
if (me.isOk) console.log(me.value.tenantId);
else console.error(me.error.code, me.error.status, me.error.detail);
```

- **Module in the browser:** `moduleFetch(usePlatform().fetch)` (the one of
  `@fundusstack/platform-sdk/api`, which the platform SDK uses too) sends the requests through the
  platform's `fetch`, which carries the session; the module never sees a
  token. `tenantUrl` must be the origin the page runs on;
  every request of a client for another origin fails with `forbidden`.
- **Bearer token:** sent as `Authorization: Bearer` with every request,
  never with the browser's cookies (`credentials: "omit"`), so in a page
  the token, not a session of the same origin, decides who calls.
  `bearerToken(() => token)` reads a token that changes before every
  request; a function that throws or rejects fails the request with
  `unauthenticated`, or with the code of the error it threw. A token is sent over HTTPS only, or over HTTP to `localhost`,
  `127.0.0.1` and `[::1]` for local development; a token that is empty or
  holds whitespace or control characters is refused before anything is sent.
- **Always:** `tenantUrl` is an origin without path, query or user info;
  every request of a client with another one fails with `bad_request`.
  Every request must go to it, and redirects are not followed, so neither a
  token nor a request body ever leaves the tenant origin.

## Resources

Each feature that adds operations to the service adds its resource here in
the same pull request (`.docs/api.md` §4).

| Call                                                                             | Operation                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `me.get()`                                                                       | `GET /v1/me`: the caller as the gateway sees it (`id`, tenant, acting app)                                                                                                                                                                                                                                                                                   |
| `gateway.create({ idempotencyKey? })`                                            | `POST /v1/gateway`: provisions the tenant's gateway (`manage_servers`); `409` `gateway_exists` when it has one                                                                                                                                                                                                                                               |
| `servers.list(input?)`, `servers.page(input?)`                                   | `GET /v1/servers`: the tenant's servers; `filter` `{ status?, owner?, search? }`, `sort` `createdAt`, `name`                                                                                                                                                                                                                                                 |
| `servers.create(registration, { idempotencyKey? })`                              | `POST /v1/servers`: registers a server and discovers its tools; `409` `gateway_not_provisioned`, `server_prefix_taken`; `422` `server_url_refused`, `discovery_failed`                                                                                                                                                                                       |
| `servers.get(id)`                                                                | `GET /v1/servers/{id}`: one server with its `etag`                                                                                                                                                                                                                                                                                                           |
| `servers.update(id, changes, { ifMatch })`                                       | `PATCH /v1/servers/{id}`: name, description, owner or URL; a new URL discovers the tools again and needs approval again. `{ status: "blocked" }` blocks an approved server, `{ status: "approved" }` unblocks it (`approve_servers`); `409` `server_status_transition_forbidden`. `{ isObserved: true }` / `false` switches observe mode (`approve_servers`) |
| `servers.delete(id, { ifMatch })`                                                | `DELETE /v1/servers/{id}`: removes the server with its tools                                                                                                                                                                                                                                                                                                 |
| `servers.credentials(id)`, `servers.updateCredentials(id, changes, { ifMatch })` | `GET`, `PATCH /v1/servers/{id}/credentials` (`server#manage`): the platform secret (`secret://…`) and its injection, or for `oauth_per_person` the OAuth configuration (`{ oauth: { issuer?, clientId?, clientSecretReference?, scopes? } }`) with the callback URL to register; `409` `credentials_not_configurable`                                        |
| `servers.tools(id).list(input?)`, `.page(input?)`                                | `GET /v1/servers/{id}/tools`: the tools as the last discovery found them, `sort` `name`                                                                                                                                                                                                                                                                      |
| `approvals.list(input?)`, `approvals.page(input?)`                               | `GET /v1/approvals`: the tenant's approval requests, newest first; `filter` `{ status?, subjectType?, subject? }`, `sort` `createdAt`                                                                                                                                                                                                                        |
| `approvals.get(id)`                                                              | `GET /v1/approvals/{id}`: one request with its `subject`, `author` (who may not decide it while a second person is asked for), `snapshot`, `warnings`, `findings` (suspicious passages of the definitions; empty does not mean harmless) and `decisions`                                                                                                     |
| `approvals.approve(id, { reason? })`                                             | `POST /v1/approvals/{id}/approve`: approves the request and its server (`approve_servers`); without a reason `400` when it has `findings`; `409` `approval_closed`                                                                                                                                                                                           |
| `approvals.reject(id, { reason })`                                               | `POST /v1/approvals/{id}/reject`: rejects the request and its server with a reason; `409` `approval_closed`                                                                                                                                                                                                                                                  |
| `reidentifications.list(input?)`, `reidentifications.page(input?)`               | `GET /v1/reidentifications`: the tenant's re-identifications, newest first; `filter` `{ status? }`; empty without `reidentify_audit` and `read_audit`                                                                                                                                                                                                        |
| `reidentifications.create({ auditRecordIds, reason })`                           | `POST /v1/reidentifications`: asks who is behind the pseudonym of the cited records; with `{ idempotencyKey? }` a retry replays the answer; `409` `subject_erased`, `reidentification_open`                                                                                                                                                                  |
| `reidentifications.get(id)`                                                      | `GET /v1/reidentifications/{id}`: one request with its reason, `auditRecordIds` and `decision`, never the identity                                                                                                                                                                                                                                           |
| `reidentifications.approve(id, { reason })`, `.reject(id, { reason })`           | `POST /v1/reidentifications/{id}/approve`, `/reject`: the second person decides with a comment; `409` `approver_is_requester`, `approval_closed`                                                                                                                                                                                                             |
| `reidentifications.reveal(id)`                                                   | `POST /v1/reidentifications/{id}/reveal`: the requester sees `{ reidentification, identity }` once; do not cache it; `409` `already_revealed`, `reveal_window_closed`                                                                                                                                                                                        |
| `servers.recommendedPermissions(id)`                                             | `GET /v1/servers/{id}/recommended-permissions`: the recommendations of the server's catalog template, resolved against its tools                                                                                                                                                                                                                             |
| `servers.applyRecommendedPermissions(id, grants, { ifMatch, idempotencyKey? })`  | `POST /v1/servers/{id}/apply-recommended-permissions` with the `etag` of `recommendedPermissions`: grants the accepted recommendations to the chosen users and teams and answers the server with its `etag`; `412` when they changed, `422` `grantee_unknown`, `409` `server_without_template`, `server_tools_not_discovered`                                |
| `templates.list()`, `templates.get(id)`                                          | `GET /v1/templates`, `GET /v1/templates/{id}`: the catalog templates (`manage_servers`); register from one with `servers.create({ owner, template: { id, variables } })`                                                                                                                                                                                     |
| `permissions.list(input?)`, `permissions.page(input?)`                           | `GET /v1/permissions`: the tenant's grants; `filter` `{ server?, tool?, subject?, access? }`, `sort` `createdAt`                                                                                                                                                                                                                                             |
| `permissions.create(grant, { idempotencyKey? })`                                 | `POST /v1/permissions`: grants `{ access, subject, serverId }` or `{ access: "tools", subject, toolId }`; resolves once in effect; `409` `permission_exists`, `422` `subject_not_found`, `503` `relationships_not_applied`                                                                                                                                   |
| `permissions.get(id)`                                                            | `GET /v1/permissions/{id}`: one grant with its `etag`                                                                                                                                                                                                                                                                                                        |
| `permissions.delete(id, { ifMatch })`                                            | `DELETE /v1/permissions/{id}`: revokes the grant (`revoking` until SpiceDB confirmed it); resolves once the revoked relationship no longer counts                                                                                                                                                                                                            |
| `permissions.checkTool(toolId, { type, id })`                                    | `GET /v1/tools/{id}/permission-check`: whether a user or service account may call the tool now (`isAllowed`), and why not                                                                                                                                                                                                                                    |
| `killSwitches.list(input?)`, `killSwitches.page(input?)`                         | `GET /v1/kill-switches`: the tenant's kill switches, active and past, with who, when and why; `filter` `{ status?, scope?, server?, tool?, person? }`, `sort` `triggeredAt` (newest first by default)                                                                                                                                                        |
| `killSwitches.create(trigger, { idempotencyKey? })`                              | `POST /v1/kill-switches` with `{ serverId, reason }`, `{ toolId, reason }` or `{ person: { type, id }, reason }`: stops the server, tool or person; resolves once the next request is refused everywhere; `409` `kill_switch_exists`, `422` `subject_not_found`, `503` `relationships_not_applied`                                                           |
| `killSwitches.get(id)`                                                           | `GET /v1/kill-switches/{id}`: one kill switch with its `etag`                                                                                                                                                                                                                                                                                                |
| `audit.wouldBeDenials(filter?)`                                                  | `GET /v1/would-be-denials`: what enforcement would have blocked in observe mode; `filter` `{ from?, to?, serverIds?, groupBy? }` (`tool` or `server`); the groups, most calls first, with the totals; `403` without `read_audit`                                                                                                                             |
| `audit.countToolCalls({ gatewayId, date, userIds })`                             | `POST /v1/gateways/{id}/count-tool-calls`: the successful, failed and blocked tool calls of the named users on a finished day (UTC), or `totals: null`; a day is counted once, so any other users get no totals for it; only for a service of the installation, `403` otherwise                                                                              |
| `killSwitches.release(id, reason)`                                               | `POST /v1/kill-switches/{id}/release`: lifts it (`releasing` until SpiceDB confirmed it, then `released`); `409` `kill_switch_released`                                                                                                                                                                                                                      |
| `auditRecords.list(input?)`, `auditRecords.page(input?)`                         | `GET /v1/audit-records`: the audit log, pseudonymised, each record with the explanation of its decision; `filter` `{ from?, to?, decision?, reason?, outcome?, virtualServer?, server?, tool?, principal? }`, `sort` `startedAt` (newest first by default)                                                                                                   |
| `auditRecords.get(id)`                                                           | `GET /v1/audit-records/{id}`: one record with `explanation` (rule, permission, summary, next step)                                                                                                                                                                                                                                                           |
| `auditRecords.exportRecords({ format?, filter })`                                | `GET /v1/audit-records/export`: the final records of a range (`filter.from` required) as a stream of JSON lines, `json` (records) or `ocsf` (OCSF 1.10.0 API Activity events); emits `gateway.audit_records.exported`                                                                                                                                        |
| `overview.denials(range?)`, `overview.usage(range?)`                             | `GET /v1/overview/denials`, `GET /v1/overview/usage`: what was blocked per reason, server and tool, and the calls per server and virtual server, of a range `{ from?, to? }` (default the last seven days, at most 92 days for denials and 31 for usage); counts only, callers never named; `403` without `read_audit`                                       |
| `overview.pending()`, `overview.stopped()`                                       | `GET /v1/overview/pending`, `GET /v1/overview/stopped`: the approval requests and re-identifications the caller may decide, and the kill switches in effect and blocked servers; a part the caller may not see is `null`                                                                                                                                     |
| `settings.get()`                                                                 | `GET /v1/settings` (`manage_settings` or `read_audit`): the gateway settings with their `etag`, and `serverApprovers`, whether no, one or several people may approve servers                                                                                                                                                                                 |
| `settings.update(id, changes, { ifMatch })`                                      | `PATCH /v1/settings` (`manage_settings`): `{ isSecondApproverRequired }`, whether nobody approves their own server; open requests keep their rules                                                                                                                                                                                                           |
| `settings.changes.list(input?)`, `.page(input?)`                                 | `GET /v1/setting-changes`: who changed which setting, when, and from which value to which, newest first; `sort` `changedAt`                                                                                                                                                                                                                                  |
| `tour.get()`, `tour.update(id, place, { ifMatch })`                              | `GET` and `PATCH /v1/me/tour`: how far the caller got in the guided tour of the console, and where they stand from now on (`status`, `focus`, `step`, `call`, always as a whole)                                                                                                                                                                             |
| `virtualServers.list(input?)`, `virtualServers.page(input?)`                     | `GET /v1/virtual-servers`: the tenant's virtual servers with their tools; `filter` `{ search? }`, `sort` `createdAt`, `name`                                                                                                                                                                                                                                 |
| `virtualServers.create(creation, { idempotencyKey? })`                           | `POST /v1/virtual-servers`: bundles tools of approved servers under one MCP URL; `409` `virtual_server_slug_taken`; `422` `tool_not_selectable`                                                                                                                                                                                                              |
| `virtualServers.get(id)`                                                         | `GET /v1/virtual-servers/{id}`: one virtual server with its `etag`; each tool with its exposed name and `available`                                                                                                                                                                                                                                          |
| `virtualServers.update(id, changes, { ifMatch })`                                | `PATCH /v1/virtual-servers/{id}`: name, description or `tools`, which replaces the selection; `409` `exposed_name_taken`; `422` `tool_not_selectable`                                                                                                                                                                                                        |
| `virtualServers.delete(id, { ifMatch })`                                         | `DELETE /v1/virtual-servers/{id}`: deletes the virtual server; its servers and tools stay                                                                                                                                                                                                                                                                    |
| `catalog.list(input?)`, `catalog.page(input?)`                                   | `GET /v1/catalog/virtual-servers` (`gateway.use`): the virtual servers with the tools of approved servers, their descriptions in English and German, and per tool `isUsable`, `reason` and `connection`; `filter` `{ search?, isUsable? }`, `sort` `name`, `slug`                                                                                            |
| `catalog.get(id)`                                                                | `GET /v1/catalog/virtual-servers/{id}`: one virtual server of the catalog with `mcpUrl` (its `mcpPath` at the tenant URL); `404` when it offers no tool                                                                                                                                                                                                      |
| `catalog.clientSetup(id)`                                                        | `GET /v1/catalog/virtual-servers/{id}/client-setup`: the MCP URL at the tenant origin and the configuration, command and install link of Claude, Cursor, VS Code and other clients; no secret                                                                                                                                                                |
| `connections.create(serverId, { idempotencyKey? })`                              | `POST /v1/connection-authorizations` (`gateway.use`): starts connecting the caller's account to the target system of an `oauth_per_person` server; open `authorizationUrl` in the browser, the gateway's callback returns to "My connections"; `409` `connection_not_required`                                                                               |
| `connections.list(input?)`, `connections.page(input?)`                           | `GET /v1/connections` (`gateway.use`): the caller's own connections, `status` `active` or `broken` (connect again), `connectedAt`, `lastUsedAt`, `scopes`, never a token; `filter` `{ server? }`, `sort` `connectedAt`, newest first by default                                                                                                              |
| `connections.get(id)`, `connections.delete(id, { ifMatch })`                     | `GET` and `DELETE /v1/connections/{id}`: one of the caller's connections with its `etag`; revokes it at the target (where it offers revocation) and deletes its tokens, `412` when it changed since it was read; `404` for another person's                                                                                                                  |

Reads take `{ signal }` to abort the request. Every attribute a caller
decides on is checked (the caller's principal and tenant, a server's owner,
status and times, a grant's access, subject and server, every answer of a
check); an answer without them is a malformed answer.

Lists use `listOperations` of `@fundusstack/platform-sdk/api`, as in the platform
SDK: `list(input?)` iterates over every page and yields one result per
item, a failure as its last result (`collect(list(input))` gives them all
or the error); `page(input?)` reads one page and returns `{ items, after }`; `input` is `{ filter?, sort?, pageSize? }`
(and `after` for `page`).

Changes use optimistic concurrency: `get`, `register` and `update` return
the server with its `etag`, and `update` and `remove` send it back as
`ifMatch` (`412` `precondition_failed` when the server changed since). A
malformed server id is refused (`bad_request`) before anything is sent.

## Errors

Every method returns `{ isOk: true, value }` or `{ isOk: false, error }`.
The error is an `IApiError` of `@fundusstack/platform-sdk/api`: a JSON:API error
document, of the gateway or of the platform proxy in front of it, gives its
`code` and `detail` from its first error and its HTTP `status`; `errors`
holds every error object in the shape `@fundusstack/server-sdk/http` writes (a
`source.pointer` names the invalid member), `retryAfter` the seconds of
`Retry-After`. `code` is a code of the error code registry of
`@fundusstack/platform-sdk/core`; an error answer without one gets its code from the
status (`401` `unauthenticated`, `404` `not_found`, …), and the code as the
gateway sent it stays in `errors[0].code`. In the browser an error the
platform's `fetch` throws keeps its code and status. A gateway that cannot
be reached or answers with a redirect is `unavailable` (`503`), a cancelled
request `client_closed_request` (`499`); a success answer that is not the
documented body is `internal` (`502`): each resource is read with a zod
schema (`src/services/to*.ts`, shared parts in `src/schemas/`) through
`toResource` of `@fundusstack/platform-sdk/api`, which drops the attributes the
schema does not name. What the SDK refuses before sending
(a malformed id, a refused tenant URL or token) has the status of its code.

## Types

`src/generated/v1.ts` is generated, never edited:
`pnpm --filter @fundusstack/gateway-sdk openapi:export` regenerates it
from the snapshot, and `pnpm openapi:check` (in CI) fails when it differs
from the committed file. `scripts/exportOpenApiTypes.ts` runs
`openapi-typescript` with `@typescript/typescript6`, since it needs the
compiler API that TypeScript 7 no longer offers. The operations of `/api/gateway/v1/health/*`, `/api/gateway/v1/version`,
`/.well-known/fundus-manifest` are on the internal service address, not on the
tenant origin, so the client has no resource for them.

## React hooks

`@fundusstack/gateway-sdk/react` wraps the resources in TanStack Query
hooks. `react` and `@tanstack/react-query` are optional peer dependencies,
shared singletons of the platform.

```tsx
import { createGatewayClient, moduleFetch } from "@fundusstack/gateway-sdk";
import { GatewayClientProvider, useMe } from "@fundusstack/gateway-sdk/react";

const client = createGatewayClient({ tenantUrl: location.origin, transport: moduleFetch(platform.fetch) });

<GatewayClientProvider client={client} tenantId={platform.tenant.id} principalId={platform.principal.id}>
  <Whoami />
</GatewayClientProvider>;

function Whoami() {
  const me = useMe();
  return me.data?.principalType ?? null;
}
```

| Hook                                                           | Reads                                                     |
| -------------------------------------------------------------- | --------------------------------------------------------- |
| `useMe`                                                        | The caller                                                |
| `useServers(input?)`                                           | One page of the servers (`{ items, after }`)              |
| `useServer(id)`                                                | One server with its `etag`                                |
| `useServerTools(id, input?)`                                   | One page of the tools of a server                         |
| `useApprovals(input?)`                                         | One page of the approval requests                         |
| `useApproval(id)`                                              | One approval request                                      |
| `useReidentifications(input?)`                                 | One page of the re-identifications                        |
| `useReidentification(id)`                                      | One re-identification, never the identity                 |
| `useRecommendedPermissions(id)`                                | The recommended permissions of a server                   |
| `useTemplates()`, `useTemplate(id)`                            | The catalog templates, one template                       |
| `usePermissions(input?)`                                       | One page of the grants                                    |
| `usePermission(id)`                                            | One grant with its `etag`                                 |
| `useToolPermissionCheck(toolId, subject)`                      | Whether the subject may call the tool now                 |
| `useConnections(input?)`                                       | One page of the caller's connections                      |
| `useKillSwitches(input?)`                                      | One page of the kill switches                             |
| `useKillSwitch(id)`                                            | One kill switch with its `etag`                           |
| `useWouldBeDenials(filter?)`                                   | What enforcement would have blocked                       |
| `useAuditRecords(input?)`                                      | One page of the audit records                             |
| `useAuditRecord(id)`                                           | One audit record with its explanation                     |
| `useDenialsOverview(range?)`, `useUsageOverview(range?)`       | What was blocked; the calls per server and virtual server |
| `useSettings()`, `useSettingChanges(input?)`                   | The gateway settings; one page of who changed them        |
| `useTour()`                                                    | How far the caller got in the guided tour                 |
| `usePendingOverview()`, `useStoppedOverview()`                 | What waits for the caller; what is stopped                |
| `useVirtualServers(input?)`                                    | One page of the virtual servers                           |
| `useVirtualServer(id)`                                         | One virtual server with its `etag`                        |
| `useCatalogVirtualServers(input?)`                             | One page of the catalog                                   |
| `useCatalogVirtualServer(id)`                                  | One virtual server of the catalog                         |
| `useClientSetup(id)`                                           | How clients connect to a virtual server                   |
| `GatewayClientProvider`, `useGatewayClient`, `gatewayQueryKey` | Client and tenant for the hooks, query keys               |

Every query key starts with `["fundus-gateway", tenantId, principalId]`:
answers depend on the principal's permissions, so cached answers never
cross tenants or principals. When the session changes, pass the new
principal (and remove the old principal's queries,
`queryClient.removeQueries({ queryKey: gatewayQueryKey(oldScope) })`).
`useMe` fails with `unauthenticated` when the gateway answers for another
principal or tenant than the provider's (the session changed while the
request ran), so that answer never enters the cache under the old key.
Queries pass TanStack's `signal`, so a cancelled query aborts its request.
A hook without a `GatewayClientProvider` above it fails its query with
`internal` instead of throwing while it renders.

TanStack Query takes a failure only as a thrown error, so the hooks unwrap
the results in their query functions with `valueOrThrow`, which throws an
`Error` whose `cause` is the `IApiError`; `apiErrorOf(query.error)` reads it
back (and returns an `IApiError` it is given as it is). Use both for the
`queryFn` and `mutationFn` of your own queries and mutations:

```ts
import { apiErrorOf, useGatewayClient, valueOrThrow } from "@fundusstack/gateway-sdk/react";

const { client } = useGatewayClient();
const approve = useMutation({
  mutationFn: async (id: string) => valueOrThrow(await client.approvals.approve(id)),
});
const closed = apiErrorOf(approve.error)?.code === "approval_closed";
```

| Export         | Purpose                                                                       |
| -------------- | ----------------------------------------------------------------------------- |
| `valueOrThrow` | The value of a result, or its `IApiError` thrown as the `cause` of an `Error` |
| `apiErrorOf`   | The `IApiError` of a query's or mutation's error; `undefined` for any other   |

## Contracts

The sub-path `@fundusstack/gateway-sdk/contracts` holds what the platform,
extensions and other products may depend on, instead of the gateway's apps:
its events, its tenant-wide permissions and its slug. The gateway's service
uses the same values, so the contracts and the running gateway never differ.
It imports only `zod`, so the service loads neither React nor the API client. What only the service uses (its manifest,
the SpiceDB schema fragment, the MCP error codes) lives in the service.

| Export                    | Contract                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `SLUG`                    | `gateway`: manifest `slug`, URLs and the ids of extension points                                              |
| `PERMISSIONS`             | The tenant-wide permissions, `gateway.<verb>_<noun>`                                                          |
| `spiceDbPermissionNameOf` | The SpiceDB name of such a permission: `gateway.read_audit` is `gateway_read_audit`                           |
| `DEMO_FEATURES`           | The features that are off in demos, each with a `name` and a `title` (below)                                  |
| `TOUR_STEPS`              | The steps of the guided tour for each focus (`ITourFocus`, `ITourStep`)                                       |
| `TOUR_CALLS`              | How a person made their own tool call in the tour (`ITourCall`)                                               |
| `isStepOfFocus`           | Whether a step belongs to a focus of the tour                                                                 |
| `IDemoFeatureName`        | Type of the `name` of one of them                                                                             |
| `eventCatalogue`          | Every event type with the zod schema of its `data`, its actors and its audience (below)                       |
| `eventTypes`              | The keys of `eventCatalogue`, each `gateway.<resource>.<event>`                                               |
| `eventSchema`             | zod schema of a whole gateway event in the plain envelope: its members, actor, `data` and `audience` per type |
| `IGatewayEventType`       | Type of one of `eventTypes`                                                                                   |
| `IGatewayEventData`       | Type of the `data` of an event type                                                                           |
| `IGatewayActor`           | Type of the actor of a gateway event, by id only                                                              |
| `IGatewayEvent`           | Type of a gateway event in the plain envelope                                                                 |
| `IGatewayEventAudience`   | Type of an entry of an event's `audience`                                                                     |
| `IEventDefinition`        | Type of an entry of `eventCatalogue`                                                                          |

### Permissions

Tenant-wide, given through roles in the platform. The gateway's manifest
declares each with an English and a German title; `use` is implicit.
`spiceDbPermissionNameOf` gives the SpiceDB name of each, as event
audiences use it: `gateway.read_audit` is `gateway_read_audit`.

| `PERMISSIONS.…`   | Permission                 | Allows                                                                                                       |
| ----------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `use`             | `gateway.use`              | Use the gateway; every MCP request needs it                                                                  |
| `manageServers`   | `gateway.manage_servers`   | Register, change and remove servers and virtual servers; grant and revoke                                    |
| `approveServers`  | `gateway.approve_servers`  | Approve or reject servers and definitions; switch observe mode                                               |
| `readAudit`       | `gateway.read_audit`       | Read and export the pseudonymised audit log                                                                  |
| `reidentifyAudit` | `gateway.reidentify_audit` | Request or approve a re-identification (four eyes)                                                           |
| `useKillSwitch`   | `gateway.use_kill_switch`  | Stop and release a server, tool, prompt or person                                                            |
| `manageSettings`  | `gateway.manage_settings`  | Change the gateway settings, such as the second person for server approvals; no other permission includes it |

### Features that are off in demos

The manifest publishes `DEMO_FEATURES` as `demoFeatures`. The service refuses
each in a demo of the platform, and the console asks `useFeature` for it and
explains it in its place. Nothing else of the gateway knows what a demo is.

| Name               | Off in a demo                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `connect_servers`  | Registering a server by URL or from a template, changing its URL, storing its credentials |
| `connect_accounts` | Connecting one's own account at a server's target system, for the first time or again     |

### Events

Every state change of the gateway emits exactly one event of
`eventCatalogue`, in the plain envelope of the platform's webhooks and
realtime channel: exactly `id`, `type`, `tenantId`, `occurredAt`, `actor`,
`data` and `audience`, with no `source`. Every type starts with the slug:
`gateway.<resource>.<event>`. `data` carries ids, never names, email
addresses or free text; every schema is strict. Parse an event with
`eventSchema` before enqueuing it; its `audience` must be that of its type
(below), which the service sets.

**Actor**, by id only, never with a display name (`eventSchema` rejects
one): _user_ is a real user and _account_ a service account, each by the
platform's UUIDv7, acting administratively; _pseudonym_ is usage by a
user, `{ type: "user", id: "psn_…" }`; _gateway_ is `{ type: "system" }`: a
definition check, the erasure of a user (FUN-89), closing, retention and
purge. Re-identifications are requested, decided and revealed only by
users (api.md rule 8). On connection events a service account carries `act: { sub }`,
the client id of its token's OAuth application, when the token has one; a pseudonym never does.

**Audience**: `permission` entries on `tenant:<tenantId>`,
never a `user` entry, required on every event. _Server readers_ are the
holders of `manage_servers`, `approve_servers` or `use_kill_switch`;
_approval readers_ those of `manage_servers` or `approve_servers` (api.md
rule 4).

| Event type                            | `data`                                                                                                              | Actor                       | Audience                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------- |
| `gateway.gateway.provisioned`         | none (the gateway's id is `tenantId`)                                                                               | user, account               | `manage_servers`                |
| `gateway.settings.changed`            | `changes` (each changed setting with its old value `from` and its new value `to`)                                   | user, account               | `manage_settings`, `read_audit` |
| `gateway.server.registered`           | `serverId`                                                                                                          | user, account               | server readers                  |
| `gateway.server.updated`              | `serverId`, `changedFields` (attribute names), `limits?` (old and new timeout, size limit, argument validation)     | user, account               | server readers                  |
| `gateway.server.credentials_changed`  | `serverId`, `credentialKind` (`personal`, `shared`, `none`); never a secret or reference                            | user, account               | server readers                  |
| `gateway.server.removed`              | `serverId`                                                                                                          | user, account               | server readers                  |
| `gateway.server.approved`             | `serverId`, `approvalId?`, `isSelfApproved`                                                                         | user, account               | approval readers                |
| `gateway.server.rejected`             | `serverId`, `approvalId?`                                                                                           | user, account               | approval readers                |
| `gateway.server.blocked`              | `serverId` (status `blocked`, FUN-69; the kill switch is separate)                                                  | user, account               | server readers                  |
| `gateway.server.unblocked`            | `serverId`                                                                                                          | user, account               | server readers                  |
| `gateway.server.observe_mode_changed` | `serverId`, `isObserved`                                                                                            | user, account               | server readers                  |
| `gateway.tool.definition_changed`     | `serverId`, `toolId`, `change` (`added`, `changed`, `removed`), `definitionHash` unless removed                     | user, account, gateway      | server readers                  |
| `gateway.tool.approved`               | `serverId`, `toolId`, `definitionHash`, `approvalId?`                                                               | user, account               | approval readers                |
| `gateway.tool.rejected`               | `serverId`, `toolId`, `definitionHash`, `approvalId?`                                                               | user, account               | approval readers                |
| `gateway.prompt.definition_changed`   | as `tool_definition_changed`, with `promptId`                                                                       | user, account, gateway      | server readers                  |
| `gateway.prompt.approved`             | as `tool_approved`, with `promptId`                                                                                 | user, account               | approval readers                |
| `gateway.prompt.rejected`             | as `tool_rejected`, with `promptId`                                                                                 | user, account               | approval readers                |
| `gateway.virtual_server.created`      | `virtualServerId`                                                                                                   | user, account               | `manage_servers`                |
| `gateway.virtual_server.updated`      | `virtualServerId`, `changedFields`                                                                                  | user, account               | `manage_servers`                |
| `gateway.virtual_server.deleted`      | `virtualServerId`                                                                                                   | user, account               | `manage_servers`                |
| `gateway.permission.granted`          | `permissionId`, `serverId`, `objectType`, `objectId`, `access`, `subjectType`, `subjectId`, `shouldIncludeSubteams` | user, account               | `manage_servers`                |
| `gateway.permission.revoked`          | as `permission_granted`                                                                                             | user, account, gateway      | `manage_servers`                |
| `gateway.kill_switch.triggered`       | `killSwitchId`, `scope` (`server`, `tool`, `prompt`, `person`), the stopped item's ids; never the person, no reason | user, account               | `use_kill_switch`               |
| `gateway.kill_switch.released`        | as `kill_switch_triggered`                                                                                          | user, account, gateway      | `use_kill_switch`               |
| `gateway.connection.created`          | `serverId`; never the connection's id                                                                               | pseudonym, account          | `read_audit`                    |
| `gateway.connection.revoked`          | `serverId`                                                                                                          | pseudonym, account, gateway | `read_audit`                    |
| `gateway.audit_records.exported`      | `format` (`json`, `ocsf`), `from`, `to`, `recordCount`; no other filters                                            | user, account               | `read_audit`                    |
| `gateway.audit_records.expired`       | `cutoff`, `recordCount`, `reidentificationCount`, `pseudonymCount`                                                  | gateway                     | `read_audit`                    |
| `gateway.tenant_data.purged`          | `dataRetainedUntil`: when the purge started. Only when the tenant lives on                                          | gateway                     | `read_audit`                    |
| `gateway.person.erased`               | `grantCount`, `killSwitchCount`, `connectionCount`, `reidentificationCount`; never the person                       | gateway                     | `read_audit`                    |
| `gateway.reidentification.requested`  | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit`              |
| `gateway.reidentification.approved`   | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit`              |
| `gateway.reidentification.rejected`   | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit`              |
| `gateway.reidentification.closed`     | `reidentificationId`, `approvalId`, `reason` (`expired`, `not_revealed`, `subject_erased`, `restored`)              | gateway                     | `reidentify_audit`              |
| `gateway.pseudonym.reidentified`      | `approvalId` only                                                                                                   | user                        | `reidentify_audit`              |
| `gateway.tour.started`                | `focus`, `step`, `call`, `isContinued`: whether the person continued a tour they had left                           | gateway                     | nobody                          |
| `gateway.tour.step_reached`           | `focus`, `step`, `call`                                                                                             | gateway                     | nobody                          |
| `gateway.tour.tool_called`            | `focus`, `step`, `call`                                                                                             | gateway                     | nobody                          |
| `gateway.tour.left`                   | `focus`, `step`, `call`                                                                                             | gateway                     | nobody                          |
| `gateway.tour.finished`               | `focus`, `step`, `call`                                                                                             | gateway                     | nobody                          |

The five events of the guided tour carry `focus`, `step` and `call` (`none`,
`client`, `browser`), values of `TOUR_STEPS` and `TOUR_CALLS`. Their actor is
the gateway and their audience is empty: they say how a tour went, never
whose it was, and nobody sees them in realtime. `tool_called` is the first
own tool call of a person in the tour, which counts as an activated demo
whichever way it was made; `call` keeps the ways apart. Going back emits
nothing.

A call of an MCP tool, prompt or resource changes nothing and is no event:
it goes only to the audit log (`audit_record`), which is read through the
audit API and exported as JSON or OCSF.

Adding an event type or an optional field is a minor change of the contracts;
removing a type, adding a required field or narrowing a field is a major one.
Consumers that parse strictly with an older version reject events with a
newer optional field or type, and an exhaustive `switch` over
`IGatewayEventType` stops compiling on a new type: update the package
before the gateway, or parse leniently.

```ts
import { eventSchema } from "@fundusstack/gateway-sdk/contracts";

const type = "gateway.server.observe_mode_changed";
const event = eventSchema.parse({
  id,
  type,
  tenantId,
  occurredAt: new Date().toISOString(),
  actor: { type: "user", id: userId },
  data: { serverId, isObserved: true },
  audience: [
    { kind: "permission", resource: `tenant:${tenantId}`, permission: "gateway_manage_servers" },
    { kind: "permission", resource: `tenant:${tenantId}`, permission: "gateway_approve_servers" },
    { kind: "permission", resource: `tenant:${tenantId}`, permission: "gateway_use_kill_switch" },
  ],
});
```

### Ids

Every resource of the gateway has a UUIDv7 as its id (§ 8.7 (1) of the HTTP
API rules), and the event `data` of the catalogue accepts nothing else for
it. The ids of the platform's resources (tenants, users, teams, service
accounts) are the platform's.

```ts
import type { IGatewayEventData } from "@fundusstack/gateway-sdk/contracts";

const data: IGatewayEventData<"gateway.server.registered"> = { serverId }; // a UUIDv7
```

## Extension points

The sub-path `@fundusstack/gateway-sdk/extension-points` holds the extension
points the console offers other modules. It needs `@fundusstack/module-sdk`
0.87 or a later 0.x as a peer dependency, which every module has; no other
sub-path does.

| Export             | Contract                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| `serverTabs`       | The extension point `gateway.server.tabs`: tabs on the page of an MCP server, any number of `component` plugins |
| `IServerTabMeta`   | Its `meta`: `{ label: { en, de } }`, the label of the tab                                                       |
| `IServerTabsProps` | The props of a tab: `{ serverId }`, a server of the current tenant                                              |

What a plugin of it gets and how the console orders the tabs:
[.docs/extension-points.md](../../.docs/extension-points.md).
