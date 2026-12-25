# @fundusstack/mcp-gateway-contracts

The contracts of the Fundus MCP Gateway: what the platform, extensions and
other products may depend on, instead of the gateway's apps: its events, its
tenant-wide permissions, its slug and the extension points of its console.
The gateway's service uses the same values, so the published contracts and
the running gateway never differ. What only the service uses (its manifest,
the SpiceDB schema fragment, the MCP error codes) lives in the service and the
internal package `@fundusstack/mcp-gateway-authz`.

| Export                     | Contract                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `SLUG`                     | `mcp-gateway`: manifest `slug`, URLs and the ids of extension points                                          |
| `PERMISSIONS`              | The tenant-wide permissions, `mcp-gateway.<verb>_<noun>`                                                      |
| `spiceDbPermissionNameOf`  | The SpiceDB name of such a permission: `mcp-gateway.read_audit` is `mcp_gateway_read_audit`                   |
| `DEMO_FEATURES`            | The features that are off in demos, each with a `name` and a `title` (below)                                  |
| `TOUR_STEPS`               | The steps of the guided tour for each focus (`ITourFocus`, `ITourStep`)                                       |
| `TOUR_CALLS`               | How a person made their own tool call in the tour (`ITourCall`)                                               |
| `isStepOfFocus`            | Whether a step belongs to a focus of the tour                                                                 |
| `IDemoFeatureName`         | Type of the `name` of one of them                                                                             |
| `eventCatalogue`           | Every event type with the zod schema of its `data`, its actors and its audience (below)                       |
| `eventTypes`               | The keys of `eventCatalogue`, each `mcp-gateway.<resource>.<event>`                                           |
| `eventSchema`              | zod schema of a whole gateway event in the plain envelope: its members, actor, `data` and `audience` per type |
| `IMcpGatewayEventType`     | Type of one of `eventTypes`                                                                                   |
| `IMcpGatewayEventData`     | Type of the `data` of an event type                                                                           |
| `IMcpGatewayActor`         | Type of the actor of a gateway event, by id only                                                              |
| `IMcpGatewayEvent`         | Type of a gateway event in the plain envelope                                                                 |
| `IMcpGatewayEventAudience` | Type of an entry of an event's `audience`                                                                     |
| `IEventDefinition`         | Type of an entry of `eventCatalogue`                                                                          |

`@fundusstack/mcp-gateway-contracts/extension-points` holds the extension
points the console offers other modules. It needs `@fundusstack/module-sdk`
0.9 or a later 0.x as a peer dependency, which every module has; the root
entry does not, so the service imports it without the module SDK.

| Export             | Contract                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `serverTabs`       | The extension point `mcp-gateway.server.tabs`: tabs on the page of an MCP server, any number of `component` plugins |
| `IServerTabMeta`   | Its `meta`: `{ label: { en, de } }`, the label of the tab                                                           |
| `IServerTabsProps` | The props of a tab: `{ serverId }`, a server of the current tenant                                                  |

What a plugin of it gets and how the console orders the tabs:
[.docs/extension-points.md](../../.docs/extension-points.md).

## Permissions

Tenant-wide, given through roles in the platform. The gateway's manifest
declares each with an English and a German title; `use` is implicit.
`spiceDbPermissionNameOf` gives the SpiceDB name of each, as event
audiences use it: `mcp-gateway.read_audit` is `mcp_gateway_read_audit`.

| `PERMISSIONS.…`   | Permission                     | Allows                                                                                                       |
| ----------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `use`             | `mcp-gateway.use`              | Use the gateway; every MCP request needs it                                                                  |
| `manageServers`   | `mcp-gateway.manage_servers`   | Register, change and remove servers and virtual servers; grant and revoke                                    |
| `approveServers`  | `mcp-gateway.approve_servers`  | Approve or reject servers and definitions; switch observe mode                                               |
| `readAudit`       | `mcp-gateway.read_audit`       | Read and export the pseudonymised audit log                                                                  |
| `reidentifyAudit` | `mcp-gateway.reidentify_audit` | Request or approve a re-identification (four eyes)                                                           |
| `useKillSwitch`   | `mcp-gateway.use_kill_switch`  | Stop and release a server, tool, prompt or person                                                            |
| `manageSettings`  | `mcp-gateway.manage_settings`  | Change the gateway settings, such as the second person for server approvals; no other permission includes it |

## Features that are off in demos

The manifest publishes `DEMO_FEATURES` as `demoFeatures`. The service refuses
each in a demo of the platform, and the console asks `useFeature` for it and
explains it in its place. Nothing else of the gateway knows what a demo is.

| Name               | Off in a demo                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `connect_servers`  | Registering a server by URL or from a template, changing its URL, storing its credentials |
| `connect_accounts` | Connecting one's own account at a server's target system, for the first time or again     |

## Events

Every state change of the gateway emits exactly one event of
`eventCatalogue`, in the plain envelope of the platform's webhooks and
realtime channel: exactly `id`, `type`, `tenantId`, `occurredAt`, `actor`,
`data` and `audience`, with no `source`. Every type starts with the slug:
`mcp-gateway.<resource>.<event>`. `data` carries ids, never names, email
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

| Event type                                | `data`                                                                                                              | Actor                       | Audience                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------- |
| `mcp-gateway.gateway.provisioned`         | none (the gateway's id is `tenantId`)                                                                               | user, account               | `manage_servers`                |
| `mcp-gateway.settings.changed`            | `changes` (each changed setting with its old value `from` and its new value `to`)                                   | user, account               | `manage_settings`, `read_audit` |
| `mcp-gateway.server.registered`           | `serverId`                                                                                                          | user, account               | server readers                  |
| `mcp-gateway.server.updated`              | `serverId`, `changedFields` (attribute names), `limits?` (old and new timeout, size limit, argument validation)     | user, account               | server readers                  |
| `mcp-gateway.server.credentials_changed`  | `serverId`, `credentialKind` (`personal`, `shared`, `none`); never a secret or reference                            | user, account               | server readers                  |
| `mcp-gateway.server.removed`              | `serverId`                                                                                                          | user, account               | server readers                  |
| `mcp-gateway.server.approved`             | `serverId`, `approvalId?`, `isSelfApproved`                                                                         | user, account               | approval readers                |
| `mcp-gateway.server.rejected`             | `serverId`, `approvalId?`                                                                                           | user, account               | approval readers                |
| `mcp-gateway.server.blocked`              | `serverId` (status `blocked`, FUN-69; the kill switch is separate)                                                  | user, account               | server readers                  |
| `mcp-gateway.server.unblocked`            | `serverId`                                                                                                          | user, account               | server readers                  |
| `mcp-gateway.server.observe_mode_changed` | `serverId`, `isObserved`                                                                                            | user, account               | server readers                  |
| `mcp-gateway.tool.definition_changed`     | `serverId`, `toolId`, `change` (`added`, `changed`, `removed`), `definitionHash` unless removed                     | user, account, gateway      | server readers                  |
| `mcp-gateway.tool.approved`               | `serverId`, `toolId`, `definitionHash`, `approvalId?`                                                               | user, account               | approval readers                |
| `mcp-gateway.tool.rejected`               | `serverId`, `toolId`, `definitionHash`, `approvalId?`                                                               | user, account               | approval readers                |
| `mcp-gateway.prompt.definition_changed`   | as `tool_definition_changed`, with `promptId`                                                                       | user, account, gateway      | server readers                  |
| `mcp-gateway.prompt.approved`             | as `tool_approved`, with `promptId`                                                                                 | user, account               | approval readers                |
| `mcp-gateway.prompt.rejected`             | as `tool_rejected`, with `promptId`                                                                                 | user, account               | approval readers                |
| `mcp-gateway.virtual_server.created`      | `virtualServerId`                                                                                                   | user, account               | `manage_servers`                |
| `mcp-gateway.virtual_server.updated`      | `virtualServerId`, `changedFields`                                                                                  | user, account               | `manage_servers`                |
| `mcp-gateway.virtual_server.deleted`      | `virtualServerId`                                                                                                   | user, account               | `manage_servers`                |
| `mcp-gateway.permission.granted`          | `permissionId`, `serverId`, `objectType`, `objectId`, `access`, `subjectType`, `subjectId`, `shouldIncludeSubteams` | user, account               | `manage_servers`                |
| `mcp-gateway.permission.revoked`          | as `permission_granted`                                                                                             | user, account, gateway      | `manage_servers`                |
| `mcp-gateway.kill_switch.triggered`       | `killSwitchId`, `scope` (`server`, `tool`, `prompt`, `person`), the stopped item's ids; never the person, no reason | user, account               | `use_kill_switch`               |
| `mcp-gateway.kill_switch.released`        | as `kill_switch_triggered`                                                                                          | user, account, gateway      | `use_kill_switch`               |
| `mcp-gateway.connection.created`          | `serverId`; never the connection's id                                                                               | pseudonym, account          | `read_audit`                    |
| `mcp-gateway.connection.revoked`          | `serverId`                                                                                                          | pseudonym, account, gateway | `read_audit`                    |
| `mcp-gateway.audit_records.exported`      | `format` (`json`, `ocsf`), `from`, `to`, `recordCount`; no other filters                                            | user, account               | `read_audit`                    |
| `mcp-gateway.audit_records.expired`       | `cutoff`, `recordCount`, `reidentificationCount`, `pseudonymCount`                                                  | gateway                     | `read_audit`                    |
| `mcp-gateway.tenant_data.purged`          | `dataRetainedUntil`: when the purge started. Only when the tenant lives on                                          | gateway                     | `read_audit`                    |
| `mcp-gateway.person.erased`               | `grantCount`, `killSwitchCount`, `connectionCount`, `reidentificationCount`; never the person                       | gateway                     | `read_audit`                    |
| `mcp-gateway.reidentification.requested`  | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit`              |
| `mcp-gateway.reidentification.approved`   | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit`              |
| `mcp-gateway.reidentification.rejected`   | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit`              |
| `mcp-gateway.reidentification.closed`     | `reidentificationId`, `approvalId`, `reason` (`expired`, `not_revealed`, `subject_erased`, `restored`)              | gateway                     | `reidentify_audit`              |
| `mcp-gateway.pseudonym.reidentified`      | `approvalId` only                                                                                                   | user                        | `reidentify_audit`              |
| `mcp-gateway.tour.started`                | `focus`, `step`, `call`, `isContinued`: whether the person continued a tour they had left                           | gateway                     | nobody                          |
| `mcp-gateway.tour.step_reached`           | `focus`, `step`, `call`                                                                                             | gateway                     | nobody                          |
| `mcp-gateway.tour.tool_called`            | `focus`, `step`, `call`                                                                                             | gateway                     | nobody                          |
| `mcp-gateway.tour.left`                   | `focus`, `step`, `call`                                                                                             | gateway                     | nobody                          |
| `mcp-gateway.tour.finished`               | `focus`, `step`, `call`                                                                                             | gateway                     | nobody                          |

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

Adding an event type or an optional field is a minor change of this package;
removing a type, adding a required field or narrowing a field is a major one.
Consumers that parse strictly with an older version reject events with a
newer optional field or type, and an exhaustive `switch` over
`IMcpGatewayEventType` stops compiling on a new type: update the package
before the gateway, or parse leniently.

```ts
import { eventSchema } from "@fundusstack/mcp-gateway-contracts";

const type = "mcp-gateway.server.observe_mode_changed";
const event = eventSchema.parse({
  id,
  type,
  tenantId,
  occurredAt: new Date().toISOString(),
  actor: { type: "user", id: userId },
  data: { serverId, isObserved: true },
  audience: [
    { kind: "permission", resource: `tenant:${tenantId}`, permission: "mcp_gateway_manage_servers" },
    { kind: "permission", resource: `tenant:${tenantId}`, permission: "mcp_gateway_approve_servers" },
    { kind: "permission", resource: `tenant:${tenantId}`, permission: "mcp_gateway_use_kill_switch" },
  ],
});
```

## Ids

Every resource of the gateway has a UUIDv7 as its id (§ 8.7 (1) of the HTTP
API rules), and the event `data` of the catalogue accepts nothing else for
it. The ids of the platform's resources (tenants, users, teams, service
accounts) are the platform's.

```ts
import type { McpGatewayEventData } from "@fundusstack/mcp-gateway-contracts";

const data: McpGatewayEventData<"mcp-gateway.server.registered"> = { serverId }; // a UUIDv7
```
