# @funduslabs/mcp-gateway-contracts

The contracts of the Fundus MCP Gateway: what the platform, extensions and
other products may depend on, instead of the gateway's apps (ADR G-0011 §13,
ADR G-0016). The gateway's service uses the same values, so the published
contracts and the running gateway never differ.

| Export                  | Contract                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `manifest`              | The gateway's `fundus-manifest.json`, declared with `defineManifest` of `@funduslabs/manifest`      |
| `manifestPath`          | `/fundus-manifest.json`, where the service serves `manifest`                                        |
| `slug`                  | `mcp-gateway`: manifest `id`, URLs and slot names                                                   |
| `eventPrefix`           | `mcp_gateway`: every event type is `mcp_gateway.<snake_resource>_<past_tense>` (ADR G-0014)         |
| `eventSource`           | `fundus-mcp-gateway`: the `source` of every `FundusEvent` the gateway emits                         |
| `idPrefixes`            | Prefixes for `createId` of `@funduslabs/core`, one per kind of record (table below)                 |
| `IdPrefix`              | Type of one of `idPrefixes`                                                                         |
| `slots`                 | Plugin slots the console offers, `mcp-gateway.<view>.<place>` (ADR G-0016 §7)                       |
| `ServerDetailTabsProps` | Props of a fill of `mcp-gateway.server_detail.tabs`: `{ serverId }`, a server of the current tenant |

## Manifest

`manifest.version` is the version of this package: a fill of a gateway slot
sets `targetVersion` to a range of it (ADR G-0016 §7.2). The manifest holds
the gateway's `id`, `name`, `description`, `version`, the platform major it
needs (`requiredPlatformVersion`) and `/mcp/{virtualServer}` as OAuth
protected resource, one per virtual server (G-0012 §7.3).

The fields of the module contract (`manifestVersion`, `eventPrefix`,
`module`, `navigation`, `slots`, localized texts) follow when the
`@funduslabs/manifest` release with ADR G-0016 is published. Permissions,
the SpiceDB schema fragment and the event types follow with FUN-105.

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
