# @fundusstack/mcp-gateway-contracts

The contracts of the Fundus MCP Gateway: what the platform, extensions and
other products may depend on, instead of the gateway's apps. The gateway's service uses the same values, so the published
contracts and the running gateway never differ.

| Export                    | Contract                                                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `manifest`                | Deprecated: the gateway's manifest in the earlier format (manifest version 1), served at `/fundus-manifest.json`; the service builds the current one |
| `manifestPath`            | Deprecated: `/fundus-manifest.json`, where the service serves `manifest`                                                                             |
| `mcpErrorCodes`           | The JSON-RPC error codes of the MCP endpoint: the protocol's and the gateway's `-31001`…`-31007`                                                     |
| `slug`                    | `mcp-gateway`: manifest `id`, URLs and the ids of extension points                                                                                   |
| `permissions`             | The tenant-wide permissions, `mcp-gateway.<verb>_<noun>`                                                                                             |
| `spiceDbPermissionNameOf` | The SpiceDB name of such a permission: `mcp-gateway.read_audit` is `mcp_gateway_read_audit`                                                          |
| `schemaFragment`          | The SpiceDB schema fragment, the manifest's `schema`                                                                                                 |
| `schemaTypes`             | Its object types: `mcp_gateway/gateway`, `…/server`, `…/tool`, `…/prompt`                                                                            |
| `objectPermissions`       | Its per-object permissions, `mcp_gateway/<definition>#<permission>`                                                                                  |
| `eventCatalogue`          | Every event type with the zod schema of its `data`, its actors and its audience (below)                                                              |
| `eventTypes`              | The keys of `eventCatalogue`, each `mcp-gateway.<resource>.<event>`                                                                                  |
| `eventSchema`             | zod schema of a whole gateway event in the plain envelope: its members, actor, `data` and `audience` per type                                        |
| `eventAudienceOf`         | The `audience` of an event type in a tenant                                                                                                          |
| `McpGatewayEventType`     | Type of one of `eventTypes`                                                                                                                          |
| `McpGatewayEventData`     | Type of the `data` of an event type                                                                                                                  |
| `McpGatewayActor`         | Type of the actor of a gateway event, by id only                                                                                                     |
| `McpGatewayEvent`         | Type of a gateway event in the plain envelope                                                                                                        |
| `McpGatewayEventAudience` | Type of an entry of an event's `audience`                                                                                                            |
| `EventDefinition`         | Type of an entry of `eventCatalogue`                                                                                                                 |

`@fundusstack/mcp-gateway-contracts/extension-points` holds the extension
points the console offers other modules. It needs `@fundusstack/module-sdk`
0.9 or a later 0.x as a peer dependency, which every module has; the root
entry does not, so the service imports it without the module SDK.

| Export            | Contract                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| `serverTabs`      | The extension point `mcp-gateway.server.tabs`: tabs on the page of an MCP server, any number of `component` plugins |
| `ServerTabMeta`   | Its `meta`: `{ label: { en, de } }`, the label of the tab                                                           |
| `ServerTabsProps` | The props of a tab: `{ serverId }`, a server of the current tenant                                                  |

What a plugin of it gets and how the console orders the tabs:
[.docs/extension-points.md](../../.docs/extension-points.md).

## Manifest

`manifest.version` is the version of this package. The manifest holds
the gateway's `id`, localized `name` and `description`, `version`, the
platform versions it works with (`requiredPlatformVersion`, `^0.0` while the
platform is `0.0`), the `eventPrefix` `mcp_gateway`, the module entry
(`/mf-manifest.json`), the permissions, the SpiceDB schema fragment, every
event type in the earlier format (`mcp_gateway.server_registered` for
`mcp-gateway.server.registered`, the type fundus-platform 0.2 accepts) and
`/mcp/{virtualServer}` as OAuth protected resource, one per virtual server.
It validates with `validateManifest` of `@funduslabs/manifest`. The
console's navigation and extension points are part of its module
configuration, not of the manifest.

## Permissions

Tenant-wide, given through roles in the platform. The manifest
declares each with an English and a German label; `use` is implicit.

| `permissions.…`   | Permission                     | Allows                                                                    |
| ----------------- | ------------------------------ | ------------------------------------------------------------------------- |
| `use`             | `mcp-gateway.use`              | Use the gateway; every MCP request needs it                               |
| `manageServers`   | `mcp-gateway.manage_servers`   | Register, change and remove servers and virtual servers; grant and revoke |
| `approveServers`  | `mcp-gateway.approve_servers`  | Approve or reject servers and definitions; switch observe mode            |
| `readAudit`       | `mcp-gateway.read_audit`       | Read and export the pseudonymised audit log                               |
| `reidentifyAudit` | `mcp-gateway.reidentify_audit` | Request or approve a re-identification (four eyes)                        |
| `useKillSwitch`   | `mcp-gateway.use_kill_switch`  | Stop and release a server, tool, prompt or person                         |

## SpiceDB schema fragment

`schemaFragment` declares `gateway` (person kill switch, `admitted`),
`server`, `tool` and `prompt`. Every definition has `relation tenant: tenant`
and every permission ends with `& tenant->member`; it passes
`schemaFragmentProblemOf` of `@funduslabs/authz`. `pnpm test:spicedb` composes
it with the platform's schema in a real SpiceDB (Testcontainers) and checks
the examples of the access model and its fail-closed cases. Virtual servers are no
SpiceDB object.

## Events

Every state change of the gateway emits exactly one event of
`eventCatalogue`, in the plain envelope of the platform's webhooks and
realtime channel: exactly `id`, `type`, `tenantId`, `occurredAt`, `actor`,
`data` and `audience`, with no `source`. Every type starts with the slug:
`mcp-gateway.<resource>.<event>`. `data` carries ids, never names, email
addresses or free text; every schema is strict. Parse an event with
`eventSchema` before enqueuing it; set `audience` with `eventAudienceOf`.

**Actor**, by id only, never with a display name (`eventSchema` rejects
one): _user_ is a real user (`usr_…`) and _account_ a service account
(`sac_…`) acting administratively; _pseudonym_ is usage by a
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

| Event type                                | `data`                                                                                                              | Actor                       | Audience           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------ |
| `mcp-gateway.gateway.provisioned`         | none (the gateway's id is `tenantId`)                                                                               | user, account               | `manage_servers`   |
| `mcp-gateway.server.registered`           | `serverId`                                                                                                          | user, account               | server readers     |
| `mcp-gateway.server.updated`              | `serverId`, `changedFields` (attribute names), `limits?` (old and new timeout, size limit, argument validation)     | user, account               | server readers     |
| `mcp-gateway.server.credentials_changed`  | `serverId`, `credentialKind` (`personal`, `shared`, `none`); never a secret or reference                            | user, account               | server readers     |
| `mcp-gateway.server.removed`              | `serverId`                                                                                                          | user, account               | server readers     |
| `mcp-gateway.server.approved`             | `serverId`, `approvalId?`, `selfApproved`                                                                           | user, account               | approval readers   |
| `mcp-gateway.server.rejected`             | `serverId`, `approvalId?`                                                                                           | user, account               | approval readers   |
| `mcp-gateway.server.blocked`              | `serverId` (status `blocked`, FUN-69; the kill switch is separate)                                                  | user, account               | server readers     |
| `mcp-gateway.server.unblocked`            | `serverId`                                                                                                          | user, account               | server readers     |
| `mcp-gateway.server.observe_mode_changed` | `serverId`, `observed`                                                                                              | user, account               | server readers     |
| `mcp-gateway.tool.definition_changed`     | `serverId`, `toolId`, `change` (`added`, `changed`, `removed`), `definitionHash` unless removed                     | user, account, gateway      | server readers     |
| `mcp-gateway.tool.approved`               | `serverId`, `toolId`, `definitionHash`, `approvalId?`                                                               | user, account               | approval readers   |
| `mcp-gateway.tool.rejected`               | `serverId`, `toolId`, `definitionHash`, `approvalId?`                                                               | user, account               | approval readers   |
| `mcp-gateway.prompt.definition_changed`   | as `tool_definition_changed`, with `promptId`                                                                       | user, account, gateway      | server readers     |
| `mcp-gateway.prompt.approved`             | as `tool_approved`, with `promptId`                                                                                 | user, account               | approval readers   |
| `mcp-gateway.prompt.rejected`             | as `tool_rejected`, with `promptId`                                                                                 | user, account               | approval readers   |
| `mcp-gateway.virtual_server.created`      | `virtualServerId`                                                                                                   | user, account               | `manage_servers`   |
| `mcp-gateway.virtual_server.updated`      | `virtualServerId`, `changedFields`                                                                                  | user, account               | `manage_servers`   |
| `mcp-gateway.virtual_server.deleted`      | `virtualServerId`                                                                                                   | user, account               | `manage_servers`   |
| `mcp-gateway.permission.granted`          | `permissionId`, `serverId`, `objectType`, `objectId`, `access`, `subjectType`, `subjectId`, `includeSubteams`       | user, account               | `manage_servers`   |
| `mcp-gateway.permission.revoked`          | as `permission_granted`                                                                                             | user, account, gateway      | `manage_servers`   |
| `mcp-gateway.kill_switch.triggered`       | `killSwitchId`, `scope` (`server`, `tool`, `prompt`, `person`), the stopped item's ids; never the person, no reason | user, account               | `use_kill_switch`  |
| `mcp-gateway.kill_switch.released`        | as `kill_switch_triggered`                                                                                          | user, account, gateway      | `use_kill_switch`  |
| `mcp-gateway.connection.created`          | `serverId`; never the connection's id                                                                               | pseudonym, account          | `read_audit`       |
| `mcp-gateway.connection.revoked`          | `serverId`                                                                                                          | pseudonym, account, gateway | `read_audit`       |
| `mcp-gateway.audit_records.exported`      | `format` (`json`, `ocsf`), `from`, `to`, `recordCount`; no other filters                                            | user, account               | `read_audit`       |
| `mcp-gateway.audit_records.expired`       | `cutoff`, `recordCount`, `reidentificationCount`, `pseudonymCount`                                                  | gateway                     | `read_audit`       |
| `mcp-gateway.tenant_data.purged`          | `dataRetainedUntil` of the license                                                                                  | gateway                     | `read_audit`       |
| `mcp-gateway.person.erased`               | `grantCount`, `killSwitchCount`, `connectionCount`, `reidentificationCount`; never the person                       | gateway                     | `read_audit`       |
| `mcp-gateway.background_work.paused`      | none: the tenant's license gives no access, its definition checks stop                                              | gateway                     | `manage_servers`   |
| `mcp-gateway.background_work.resumed`     | none: the license gives access again, definition checks restart                                                     | gateway                     | `manage_servers`   |
| `mcp-gateway.reidentification.requested`  | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit` |
| `mcp-gateway.reidentification.approved`   | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit` |
| `mcp-gateway.reidentification.rejected`   | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit` |
| `mcp-gateway.reidentification.closed`     | `reidentificationId`, `approvalId`, `reason` (`expired`, `not_revealed`, `subject_erased`, `restored`)              | gateway                     | `reidentify_audit` |
| `mcp-gateway.pseudonym.reidentified`      | `approvalId` only                                                                                                   | user                        | `reidentify_audit` |

A call of an MCP tool, prompt or resource changes nothing and is no event:
it goes only to the audit log (`audit_record`), which is read through the
audit API and exported as JSON or OCSF.

Adding an event type or an optional field is a minor change of this package;
removing a type, adding a required field or narrowing a field is a major one.
Consumers that parse strictly with an older version reject events with a
newer optional field or type, and an exhaustive `switch` over
`McpGatewayEventType` stops compiling on a new type: update the package
before the gateway, or parse leniently.

```ts
import { eventAudienceOf, eventSchema } from "@fundusstack/mcp-gateway-contracts";

const type = "mcp-gateway.server.observe_mode_changed";
const event = eventSchema.parse({
  id,
  type,
  tenantId,
  occurredAt: new Date().toISOString(),
  actor: { type: "user", id: userId },
  data: { serverId, observed: true },
  audience: eventAudienceOf(type, tenantId),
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
