# @funduslabs/mcp-gateway-contracts

The contracts of the Fundus MCP Gateway: what the platform, extensions and
other products may depend on, instead of the gateway's apps (ADR G-0011 §13,
ADR G-0016). The gateway's service uses the same values, so the published
contracts and the running gateway never differ.

| Export                  | Contract                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `manifest`              | The gateway's `fundus-manifest.json` (manifest version 1), declared with `defineManifest` of `@funduslabs/manifest` |
| `manifestPath`          | `/fundus-manifest.json`, where the service serves `manifest`                                                        |
| `mcpErrorCodes`         | The JSON-RPC error codes of the MCP endpoint: the protocol's and the gateway's `-31001`…`-31007` (ADR 0015)         |
| `slug`                  | `mcp-gateway`: manifest `id`, URLs and slot names                                                                   |
| `permissions`           | The tenant-wide permissions of ADR 0001 §1, `mcp_gateway.<verb>_<noun>`                                             |
| `schemaFragment`        | The SpiceDB schema fragment of ADR 0001 §2, the manifest's `schema`                                                 |
| `schemaTypes`           | Its object types: `mcp_gateway/gateway`, `…/server`, `…/tool`, `…/prompt`                                           |
| `objectPermissions`     | Its per-object permissions, `mcp_gateway/<definition>#<permission>`                                                 |
| `eventPrefix`           | `mcp_gateway`: every event type is `mcp_gateway.<snake_resource>_<past_tense>` (ADR G-0014)                         |
| `eventSource`           | `fundus-mcp-gateway`: the `source` of every `FundusEvent` the gateway emits                                         |
| `eventCatalogue`        | Every event type with the zod schema of its `data`, its actors and its audience (below)                             |
| `eventTypes`            | The keys of `eventCatalogue`; the manifest's `events`                                                               |
| `eventSchema`           | zod schema of a whole gateway `FundusEvent`: envelope, actor, `data` and `audience` per type                        |
| `eventAudienceOf`       | The `audience` of an event type in a tenant                                                                         |
| `McpGatewayEventType`   | Type of one of `eventTypes`                                                                                         |
| `McpGatewayEventData`   | Type of the `data` of an event type                                                                                 |
| `McpGatewayActor`       | Type of the actor of a gateway event, by id only                                                                    |
| `McpGatewayEvent`       | Type of a gateway `FundusEvent`                                                                                     |
| `EventDefinition`       | Type of an entry of `eventCatalogue`                                                                                |
| `idPrefixes`            | Prefixes for `createId` of `@funduslabs/core`, one per kind of record (table below)                                 |
| `IdPrefix`              | Type of one of `idPrefixes`                                                                                         |
| `slots`                 | Plugin slots the console offers, `mcp-gateway.<view>.<place>` (ADR G-0016 §7)                                       |
| `ServerDetailTabsProps` | Props of a fill of `mcp-gateway.server_detail.tabs`: `{ serverId }`, a server of the current tenant                 |

## Manifest

`manifest.version` is the version of this package: a fill of a gateway slot
sets `targetVersion` to a range of it (ADR G-0016 §7.2). The manifest holds
the gateway's `id`, localized `name` and `description`, `version`, the
platform versions it works with (`requiredPlatformVersion`, `^0.0` while the
platform is `0.0`), the `eventPrefix`, the module entry
(`/mf-manifest.json`), the permissions, the SpiceDB schema fragment, every
event type, `/mcp/{virtualServer}` as OAuth protected resource, one per
virtual server (G-0012 §7.3), and the slots it offers. It validates with
`validateManifest` of `@funduslabs/manifest`. Navigation and API routes
follow with the module and the service.

## Permissions

Tenant-wide, given through roles in the platform (ADR 0001 §1). The manifest
declares each with an English and a German label; `use` is implicit.

| `permissions.…`   | Permission                     | Allows                                                                    |
| ----------------- | ------------------------------ | ------------------------------------------------------------------------- |
| `use`             | `mcp_gateway.use`              | Use the gateway; every MCP request needs it                               |
| `manageServers`   | `mcp_gateway.manage_servers`   | Register, change and remove servers and virtual servers; grant and revoke |
| `approveServers`  | `mcp_gateway.approve_servers`  | Approve or reject servers and definitions; switch observe mode            |
| `readAudit`       | `mcp_gateway.read_audit`       | Read and export the pseudonymised audit log                               |
| `reidentifyAudit` | `mcp_gateway.reidentify_audit` | Request or approve a re-identification (four eyes, ADR 0003)              |
| `useKillSwitch`   | `mcp_gateway.use_kill_switch`  | Stop and release a server, tool, prompt or person                         |

## SpiceDB schema fragment

`schemaFragment` is the fragment of
[ADR 0001 §2](../../docs/decisions/0001-access-model-and-spicedb-schema.md)
(a test keeps the two equal): `gateway` (person kill switch, `admitted`),
`server`, `tool` and `prompt`. Every definition has `relation tenant: tenant`
and every permission ends with `& tenant->member`; it passes
`schemaFragmentProblemOf` of `@funduslabs/authz`. `pnpm test:spicedb` composes
it with the platform's schema in a real SpiceDB (Testcontainers) and checks
the examples of ADR 0001 and its fail-closed cases. Virtual servers are no
SpiceDB object.

## Events

Every state change of the gateway emits exactly one event of
`eventCatalogue` (ADR G-0011 §8.2), with `source: "fundus-mcp-gateway"` and a
`tenantId`. `data` carries ids, never names, email addresses or free text
(ADR G-0012 §9.1); every schema is strict. Parse an event with `eventSchema`
before enqueuing it; set `audience` with `eventAudienceOf`.

**Actor**, by id only, never with a display name (`eventSchema` rejects
one): _user_ is a real user (`usr_…`) and _account_ a service account
(`sac_…`) acting administratively (ADR 0003 §2.3); _pseudonym_ is usage by a
user, `{ type: "user", id: "psn_…", pseudonymous: true }` (ADR 0003 §2.4,
§2.5); _gateway_ is `{ type: "system", id: "fundus-mcp-gateway" }`: a
definition check, the erasure of a user (FUN-89), closing, retention and
purge. Re-identifications are requested, decided and revealed only by
users (api.md rule 8). On usage events a service account carries `act`,
the OAuth application of its token, when the token has one (ADR 0003
§2.5); a pseudonym never does.

**Audience** (ADR G-0012 §9.2): `permission` entries on `tenant:<tenantId>`,
never a `user` entry, required on every event. _Server readers_ are the
holders of `manage_servers`, `approve_servers` or `use_kill_switch`;
_approval readers_ those of `manage_servers` or `approve_servers` (api.md
rule 4).

| Event type                                | `data`                                                                                                              | Actor                       | Audience           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------- | ------------------ |
| `mcp_gateway.gateway_provisioned`         | none (the gateway's id is `tenantId`)                                                                               | user, account               | `manage_servers`   |
| `mcp_gateway.server_registered`           | `serverId`                                                                                                          | user, account               | server readers     |
| `mcp_gateway.server_updated`              | `serverId`, `changedFields` (attribute names), `limits?` (old and new timeout, size limit, argument validation)     | user, account               | server readers     |
| `mcp_gateway.server_credentials_changed`  | `serverId`, `credentialKind` (`personal`, `shared`, `none`); never a secret or reference                            | user, account               | server readers     |
| `mcp_gateway.server_removed`              | `serverId`                                                                                                          | user, account               | server readers     |
| `mcp_gateway.server_approved`             | `serverId`, `approvalId?`, `selfApproved`                                                                           | user, account               | approval readers   |
| `mcp_gateway.server_rejected`             | `serverId`, `approvalId?`                                                                                           | user, account               | approval readers   |
| `mcp_gateway.server_blocked`              | `serverId` (status `blocked`, FUN-69; the kill switch is separate)                                                  | user, account               | server readers     |
| `mcp_gateway.server_unblocked`            | `serverId`                                                                                                          | user, account               | server readers     |
| `mcp_gateway.server_observe_mode_changed` | `serverId`, `observed`                                                                                              | user, account               | server readers     |
| `mcp_gateway.tool_definition_changed`     | `serverId`, `toolId`, `change` (`added`, `changed`, `removed`), `definitionHash` unless removed                     | user, account, gateway      | server readers     |
| `mcp_gateway.tool_approved`               | `serverId`, `toolId`, `definitionHash`, `approvalId?`                                                               | user, account               | approval readers   |
| `mcp_gateway.tool_rejected`               | `serverId`, `toolId`, `definitionHash`, `approvalId?`                                                               | user, account               | approval readers   |
| `mcp_gateway.prompt_definition_changed`   | as `tool_definition_changed`, with `promptId`                                                                       | user, account, gateway      | server readers     |
| `mcp_gateway.prompt_approved`             | as `tool_approved`, with `promptId`                                                                                 | user, account               | approval readers   |
| `mcp_gateway.prompt_rejected`             | as `tool_rejected`, with `promptId`                                                                                 | user, account               | approval readers   |
| `mcp_gateway.virtual_server_created`      | `virtualServerId`                                                                                                   | user, account               | `manage_servers`   |
| `mcp_gateway.virtual_server_updated`      | `virtualServerId`, `changedFields`                                                                                  | user, account               | `manage_servers`   |
| `mcp_gateway.virtual_server_deleted`      | `virtualServerId`                                                                                                   | user, account               | `manage_servers`   |
| `mcp_gateway.permission_granted`          | `permissionId`, `serverId`, `objectType`, `objectId`, `access`, `subjectType`, `subjectId`, `includeSubteams`       | user, account               | `manage_servers`   |
| `mcp_gateway.permission_revoked`          | as `permission_granted`                                                                                             | user, account, gateway      | `manage_servers`   |
| `mcp_gateway.kill_switch_triggered`       | `killSwitchId`, `scope` (`server`, `tool`, `prompt`, `person`), the stopped item's ids; never the person, no reason | user, account               | `use_kill_switch`  |
| `mcp_gateway.kill_switch_released`        | as `kill_switch_triggered`                                                                                          | user, account, gateway      | `use_kill_switch`  |
| `mcp_gateway.connection_created`          | `serverId`; never the connection's id                                                                               | pseudonym, account          | `read_audit`       |
| `mcp_gateway.connection_revoked`          | `serverId`                                                                                                          | pseudonym, account, gateway | `read_audit`       |
| `mcp_gateway.audit_records_exported`      | `format` (`json`, `ocsf`), `from`, `to`, `recordCount`; no other filters                                            | user, account               | `read_audit`       |
| `mcp_gateway.audit_records_expired`       | `cutoff`, `recordCount`, `reidentificationCount`, `pseudonymCount`                                                  | gateway                     | `read_audit`       |
| `mcp_gateway.tenant_data_purged`          | `dataRetainedUntil` of the license (ADR 0003 §5.3)                                                                  | gateway                     | `read_audit`       |
| `mcp_gateway.person_erased`               | `grantCount`, `killSwitchCount`, `connectionCount`, `reidentificationCount`; never the person (ADR 0032)            | gateway                     | `read_audit`       |
| `mcp_gateway.background_work_paused`      | none: the tenant's license gives no access, its definition checks stop (ADR 0032)                                   | gateway                     | `manage_servers`   |
| `mcp_gateway.background_work_resumed`     | none: the license gives access again, definition checks restart (ADR 0032)                                          | gateway                     | `manage_servers`   |
| `mcp_gateway.reidentification_requested`  | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit` |
| `mcp_gateway.reidentification_approved`   | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit` |
| `mcp_gateway.reidentification_rejected`   | `reidentificationId`, `approvalId`                                                                                  | user                        | `reidentify_audit` |
| `mcp_gateway.reidentification_closed`     | `reidentificationId`, `approvalId`, `reason` (`expired`, `not_revealed`, `subject_erased`, `restored`)              | gateway                     | `reidentify_audit` |
| `mcp_gateway.pseudonym_reidentified`      | `approvalId` only                                                                                                   | user                        | `reidentify_audit` |
| `mcp_gateway.tool_called`                 | call fields; `decision` `allowed` or `observed` (then `wouldHaveBeenDenied: true`)                                  | pseudonym, account          | `read_audit`       |
| `mcp_gateway.tool_denied`                 | call fields; `decision` and `outcome` `denied`                                                                      | pseudonym, account          | `read_audit`       |
| `mcp_gateway.prompt_retrieved`            | call fields; `decision` `allowed`                                                                                   | pseudonym, account          | `read_audit`       |
| `mcp_gateway.prompt_denied`               | call fields; `decision` and `outcome` `denied`                                                                      | pseudonym, account          | `read_audit`       |
| `mcp_gateway.resource_read`               | call fields without `itemId` and `exposedName`                                                                      | pseudonym, account          | `read_audit`       |
| `mcp_gateway.resource_denied`             | as `resource_read`, denied                                                                                          | pseudonym, account          | `read_audit`       |
| `mcp_gateway.completion_requested`        | call fields; `itemType` `prompt` or `resource`                                                                      | pseudonym, account          | `read_audit`       |
| `mcp_gateway.completion_denied`           | as `completion_requested`, denied                                                                                   | pseudonym, account          | `read_audit`       |

**Call fields** are the allowlist of ADR 0003 §2.5: `auditRecordId`,
`virtualServerId`, `serverId`, `method`, `itemType`, `itemId` and
`exposedName` (tools and prompts only), `decision`, `reason`, `permission`
(one that decides the method), `wouldHaveBeenDenied`, `outcome`, `errorCode`
and `durationMs`. A refusal carries `errorCode`, the code of its `reason`;
its `serverId`, item and `permission` are absent when it came before they
resolved or before SpiceDB was asked, and is required for
`permission_missing`. `permission` may be `gateway#admitted`, or
`server#sample` for a refused later round of a tool call, prompt or resource
read; a completion names the permission of its item type. `exposedName`
follows ADR 0002 §3.3 (`[A-Za-z0-9_-]`, at most 64 characters). Never the client, trace or request ids, the credential kind,
sizes, arguments, results or resource URIs.

Adding an event type or an optional field is a minor change of this package;
removing a type, adding a required field or narrowing a field is a major one.
Consumers that parse strictly with an older version reject events with a
newer optional field or type, and an exhaustive `switch` over
`McpGatewayEventType` stops compiling on a new type: update the package
before the gateway, or parse leniently.

```ts
import { createEvent } from "@funduslabs/core";
import { eventAudienceOf, eventSchema, eventSource } from "@funduslabs/mcp-gateway-contracts";

const type = "mcp_gateway.server_observe_mode_changed";
const event = eventSchema.parse({
  ...createEvent({ type, source: eventSource, tenantId, actor, data: { serverId, observed: true } }),
  audience: eventAudienceOf(type, tenantId),
});
```

## ID prefixes

| Record                    | Prefix | Example    |
| ------------------------- | ------ | ---------- |
| server                    | `srv`  | `srv_01j…` |
| virtual server            | `vsr`  | `vsr_01j…` |
| tool                      | `tol`  | `tol_01j…` |
| prompt                    | `prm`  | `prm_01j…` |
| permission grant          | `pgr`  | `pgr_01j…` |
| kill switch               | `ksw`  | `ksw_01j…` |
| connection                | `mcn`  | `mcn_01j…` |
| connection authorization  | `mca`  | `mca_01j…` |
| audit record              | `aud`  | `aud_01j…` |
| approval                  | `apv`  | `apv_01j…` |
| re-identification request | `rid`  | `rid_01j…` |

They differ from the prefixes of the platform and the stack packages
(`con` is the platform's OAuth consent, `apr` the default of
`@funduslabs/approvals`), so an id shows which product created it.

```ts
import { createEvent, createId } from "@funduslabs/core";
import { eventPrefix, eventSource, idPrefixes } from "@funduslabs/mcp-gateway-contracts";

const id = createId(idPrefixes.server);
const event = createEvent({
  type: `${eventPrefix}.server_registered`,
  source: eventSource,
  tenantId,
  actor,
  data: { serverId: id },
});
```
