# @fundusstack/mcp-gateway-sdk

The client of the Fundus MCP Gateway API, for the gateway's console and for
automation:
hand-written and domain-shaped, on types generated with `openapi-typescript`
from the service's OpenAPI snapshot
([`apps/service-mcp-gateway/openapi/v1.json`](../../apps/service-mcp-gateway/openapi/v1.json)),
requests made with `openapi-fetch`, answers read by the JSON:API client
core of [`@fundusstack/platform-sdk/api`](https://github.com/funduslabs/fundus-stack/tree/main/packages/platform-sdk), as in `@fundusstack/platform-sdk`. Every
method returns an `IResult` of `@fundusstack/platform-sdk/core` whose error is an
`IApiError` (see [Errors](#errors)); nothing throws. This package holds only what is the gateway's: its origin,
transports, resources and hooks.

| Export                               | Purpose                                                                                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createMcpGatewayClient`             | `createMcpGatewayClient({ tenantUrl, transport, fetch? })` → `{ me, gateway, servers, approvals, templates, permissions, killSwitches, virtualServers, catalog, audit, reidentifications, auditRecords, overview }` |
| `moduleFetch`                        | Transport of the console in the browser (from `@fundusstack/platform-sdk/api`)                                                                                                                                      |
| `bearerToken`                        | Transport of automation: an access token the platform issued to a service account or an OAuth client, as a result (`bad_request` for an empty token)                                                                |
| `collect`                            | Every item of `list(input?)` in an array, or the error that ended the list                                                                                                                                          |
| `IApiError`, `IApiErrorObject`       | The error of every result, from `@fundusstack/platform-sdk/api`                                                                                                                                                     |
| `IGatewayTransport`                  | What `transport` takes: an `IModuleFetchTransport` or an `IBearerTokenTransport`                                                                                                                                    |
| `paths`, `components`, `operations`  | The generated OpenAPI types                                                                                                                                                                                         |
| `ICaller`, `IServer`, `IApproval`, … | Domain types of the resources: the `id` and the attributes, flat                                                                                                                                                    |
| `IFetchFunction`, `IRequestSettings` | `fetch` and request options, from `@fundusstack/platform-sdk/api`                                                                                                                                                   |

The sub-path `@fundusstack/mcp-gateway-sdk/react` holds the TanStack Query
hooks (see [React hooks](#react-hooks)).

## Transports

Every request goes to the tenant origin, `<tenantUrl>/api/mcp-gateway/v1/…`.
The platform proxy authenticates the caller's credential, checks
`mcp-gateway.use` and forwards the request with a product JWT
(`.docs/api.md` §1); the gateway never sees the caller's own credential. The
transport is chosen when the client is created.

```ts
import { bearerToken, createMcpGatewayClient, moduleFetch } from "@fundusstack/mcp-gateway-sdk";

// The console module in the browser: the platform's fetch carries the session.
const gateway = createMcpGatewayClient({
  tenantUrl: location.origin,
  transport: moduleFetch(platform.fetch),
});

// Automation: an access token of a service account or an OAuth client.
const transport = bearerToken(process.env.FUNDUS_TOKEN ?? "");
if (!transport.isOk) throw new Error(transport.error.detail);
const gateway = createMcpGatewayClient({ tenantUrl: "https://acme.example.com", transport: transport.value });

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
| `killSwitches.release(id, reason)`                                               | `POST /v1/kill-switches/{id}/release`: lifts it (`releasing` until SpiceDB confirmed it, then `released`); `409` `kill_switch_released`                                                                                                                                                                                                                      |
| `auditRecords.list(input?)`, `auditRecords.page(input?)`                         | `GET /v1/audit-records`: the audit log, pseudonymised, each record with the explanation of its decision; `filter` `{ from?, to?, decision?, reason?, outcome?, virtualServer?, server?, tool?, principal? }`, `sort` `startedAt` (newest first by default)                                                                                                   |
| `auditRecords.get(id)`                                                           | `GET /v1/audit-records/{id}`: one record with `explanation` (rule, permission, summary, next step)                                                                                                                                                                                                                                                           |
| `auditRecords.exportRecords({ format?, filter })`                                | `GET /v1/audit-records/export`: the final records of a range (`filter.from` required) as a stream of JSON lines, `json` (records) or `ocsf` (OCSF 1.10.0 API Activity events); emits `mcp-gateway.audit_records.exported`                                                                                                                                    |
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
| `catalog.list(input?)`, `catalog.page(input?)`                                   | `GET /v1/catalog/virtual-servers` (`mcp-gateway.use`): the virtual servers with the tools of approved servers, their descriptions in English and German, and per tool `isUsable`, `reason` and `connection`; `filter` `{ search?, isUsable? }`, `sort` `name`, `slug`                                                                                        |
| `catalog.get(id)`                                                                | `GET /v1/catalog/virtual-servers/{id}`: one virtual server of the catalog with `mcpUrl` (its `mcpPath` at the tenant URL); `404` when it offers no tool                                                                                                                                                                                                      |
| `catalog.clientSetup(id)`                                                        | `GET /v1/catalog/virtual-servers/{id}/client-setup`: the MCP URL at the tenant origin and the configuration, command and install link of Claude, Cursor, VS Code and other clients; no secret                                                                                                                                                                |
| `connections.create(serverId, { idempotencyKey? })`                              | `POST /v1/connection-authorizations` (`mcp-gateway.use`): starts connecting the caller's account to the target system of an `oauth_per_person` server; open `authorizationUrl` in the browser, the gateway's callback returns to "My connections"; `409` `connection_not_required`                                                                           |
| `connections.list(input?)`, `connections.page(input?)`                           | `GET /v1/connections` (`mcp-gateway.use`): the caller's own connections, `status` `active` or `broken` (connect again), `connectedAt`, `lastUsedAt`, `scopes`, never a token; `filter` `{ server? }`, `sort` `connectedAt`, newest first by default                                                                                                          |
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
`pnpm --filter @fundusstack/mcp-gateway-sdk openapi:export` regenerates it
from the snapshot, and `pnpm openapi:check` (in CI) fails when it differs
from the committed file. `scripts/exportOpenApiTypes.ts` runs
`openapi-typescript` with `@typescript/typescript6`, since it needs the
compiler API that TypeScript 7 no longer offers. The operations of `/api/mcp-gateway/v1/health/*`, `/api/mcp-gateway/v1/version`,
`/.well-known/fundus-manifest` are on the internal service address, not on the
tenant origin, so the client has no resource for them.

## React hooks

`@fundusstack/mcp-gateway-sdk/react` wraps the resources in TanStack Query
hooks. `react` and `@tanstack/react-query` are optional peer dependencies,
shared singletons of the platform.

```tsx
import { createMcpGatewayClient, moduleFetch } from "@fundusstack/mcp-gateway-sdk";
import { McpGatewayClientProvider, useMe } from "@fundusstack/mcp-gateway-sdk/react";

const client = createMcpGatewayClient({ tenantUrl: location.origin, transport: moduleFetch(platform.fetch) });

<McpGatewayClientProvider client={client} tenantId={platform.tenant.id} principalId={platform.principal.id}>
  <Whoami />
</McpGatewayClientProvider>;

function Whoami() {
  const me = useMe();
  return me.data?.principalType ?? null;
}
```

| Hook                                                                    | Reads                                                     |
| ----------------------------------------------------------------------- | --------------------------------------------------------- |
| `useMe`                                                                 | The caller                                                |
| `useServers(input?)`                                                    | One page of the servers (`{ items, after }`)              |
| `useServer(id)`                                                         | One server with its `etag`                                |
| `useServerTools(id, input?)`                                            | One page of the tools of a server                         |
| `useApprovals(input?)`                                                  | One page of the approval requests                         |
| `useApproval(id)`                                                       | One approval request                                      |
| `useReidentifications(input?)`                                          | One page of the re-identifications                        |
| `useReidentification(id)`                                               | One re-identification, never the identity                 |
| `useRecommendedPermissions(id)`                                         | The recommended permissions of a server                   |
| `useTemplates()`, `useTemplate(id)`                                     | The catalog templates, one template                       |
| `usePermissions(input?)`                                                | One page of the grants                                    |
| `usePermission(id)`                                                     | One grant with its `etag`                                 |
| `useToolPermissionCheck(toolId, subject)`                               | Whether the subject may call the tool now                 |
| `useConnections(input?)`                                                | One page of the caller's connections                      |
| `useKillSwitches(input?)`                                               | One page of the kill switches                             |
| `useKillSwitch(id)`                                                     | One kill switch with its `etag`                           |
| `useWouldBeDenials(filter?)`                                            | What enforcement would have blocked                       |
| `useAuditRecords(input?)`                                               | One page of the audit records                             |
| `useAuditRecord(id)`                                                    | One audit record with its explanation                     |
| `useDenialsOverview(range?)`, `useUsageOverview(range?)`                | What was blocked; the calls per server and virtual server |
| `useSettings()`, `useSettingChanges(input?)`                            | The gateway settings; one page of who changed them        |
| `useTour()`                                                             | How far the caller got in the guided tour                 |
| `usePendingOverview()`, `useStoppedOverview()`                          | What waits for the caller; what is stopped                |
| `useVirtualServers(input?)`                                             | One page of the virtual servers                           |
| `useVirtualServer(id)`                                                  | One virtual server with its `etag`                        |
| `useCatalogVirtualServers(input?)`                                      | One page of the catalog                                   |
| `useCatalogVirtualServer(id)`                                           | One virtual server of the catalog                         |
| `useClientSetup(id)`                                                    | How clients connect to a virtual server                   |
| `McpGatewayClientProvider`, `useMcpGatewayClient`, `mcpGatewayQueryKey` | Client and tenant for the hooks, query keys               |

Every query key starts with `["fundus-mcp-gateway", tenantId, principalId]`:
answers depend on the principal's permissions, so cached answers never
cross tenants or principals. When the session changes, pass the new
principal (and remove the old principal's queries,
`queryClient.removeQueries({ queryKey: mcpGatewayQueryKey(oldScope) })`).
`useMe` fails with `unauthenticated` when the gateway answers for another
principal or tenant than the provider's (the session changed while the
request ran), so that answer never enters the cache under the old key.
Queries pass TanStack's `signal`, so a cancelled query aborts its request.
A hook without a `McpGatewayClientProvider` above it fails its query with
`internal` instead of throwing while it renders.

TanStack Query takes a failure only as a thrown error, so the hooks unwrap
the results in their query functions with `valueOrThrow`, which throws an
`Error` whose `cause` is the `IApiError`; `apiErrorOf(query.error)` reads it
back (and returns an `IApiError` it is given as it is). Use both for the
`queryFn` and `mutationFn` of your own queries and mutations:

```ts
import { apiErrorOf, useMcpGatewayClient, valueOrThrow } from "@fundusstack/mcp-gateway-sdk/react";

const { client } = useMcpGatewayClient();
const approve = useMutation({
  mutationFn: async (id: string) => valueOrThrow(await client.approvals.approve(id)),
});
const closed = apiErrorOf(approve.error)?.code === "approval_closed";
```

| Export         | Purpose                                                                       |
| -------------- | ----------------------------------------------------------------------------- |
| `valueOrThrow` | The value of a result, or its `IApiError` thrown as the `cause` of an `Error` |
| `apiErrorOf`   | The `IApiError` of a query's or mutation's error; `undefined` for any other   |
