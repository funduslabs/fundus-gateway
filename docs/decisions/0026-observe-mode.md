# 0026: Observe mode

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §1, §2, §3, §7, §8,
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §1, §2, §4,
  [ADR 0020](./0020-call-path-authorisation.md),
  [ADR 0022](./0022-audit-write-path.md),
  [ADR 0023](./0023-kill-switch.md),
  [docs/api.md](../api.md) rules 2, 3 and 7

## Context

ADR 0001 §7 decides what observe mode is. It is set per server
(`server#observed`) by a holder of `mcp_gateway.approve_servers`. While a
server is observed, `tool#admit` holds for every available tool of the
server and `tool#call` is still evaluated. An admitted call without `call`
is recorded as `observed` and emitted as `mcp_gateway.tool_called` with
`wouldHaveBeenDenied: true`. Approval and every kill switch stay enforced.
Observe mode covers tools only, and the planned `call_planned` permission is
dropped. The call path already evaluates `tool#admit` and `tool#call` in one
batch (ADR 0020), and the audit write path records the `observed` decision
(ADR 0022). FUN-79 adds what was missing, and these questions were open:

- how the switch appears in the API and what it writes;
- what the gateway does in the window between switching observe mode off
  and SpiceDB applying the deletion of `server#observed`;
- how the console asks "what would enforcement have blocked?" (count by
  tool, server and team over a time range).

## Decision

### 1. The switch is an attribute of the server

`servers` gains the attribute `observed` (`false` for a new server).
`PATCH /v1/servers/{id}` with `{ "observed": true }` or `false` switches
it. Like `status`, it is sent on its own (`400` otherwise), because it
needs another permission (`mcp_gateway/server#approve`, so a server that
the caller may not approve is `404`) and has its own event. It may be
switched in any status: observe mode widens only `tool#admit`, which is
built on `available`, so an unapproved, blocked or stopped server admits
nothing either way.

A change, in one transaction:

- sets `servers_server.observed`;
- emits `mcp_gateway.server_observe_mode_changed` with `serverId` and
  `observed`;
- queues the relationship change in the outbox: `touch` of
  `server#observed@mcp_gateway/gateway:<tenant id>` to switch it on,
  `delete` of it to switch it off (ADR 0001 §2, §8; first the wildcards
  `user:*` and `service_account:*`, which the platform refuses, until the
  amendment of ADR 0001 of 2026-12-03).

After the commit the request applies the queued change at once, like every
server state change. Setting the current value changes nothing and emits
nothing. Observe mode is kept when the server's URL changes or when it is
blocked. It ends with the server, whose relationships are all deleted.

### 2. Enforcing wins in PostgreSQL first

`tool#admit` comes from SpiceDB, which applies the outbox asynchronously.
Without a second check, a server switched back to enforcing would keep
admitting ungranted calls until the deletion of `server#observed` is
applied. Like approval (ADR 0001 §3), observe mode therefore counts only
while **PostgreSQL and SpiceDB both say so**:

- `tools/call`: a call where `tool#admit` holds but `tool#call` does not is
  admitted as `observed` only when the server's PostgreSQL record is
  observed. Otherwise it is denied with `permission_missing`, as without
  observe mode. The evaluation stays one request.
- `tools/list`, the catalog's `usable`, and the `allowed` of
  `checkToolPermission` evaluate `tool#admit` only for tools of servers
  observed in PostgreSQL, and `tool#call` for every other tool. The
  number of checks does not change.

Switching observe mode off therefore enforces the next request on every
instance, even before SpiceDB applied it. Switching it on is fail-closed:
calls stay enforced until SpiceDB has the relationship.

### 3. "What would enforcement have blocked"

`GET /v1/would-be-denials` (tag `audit`) counts the audit records with
`decision = 'observed'` in a time range `[filter[from], filter[to])`. The
default range is the seven days before now, and a range may be at most 92
days long (`400` otherwise). The query runs on a partial index
`audit_record_observed (tenant_id, started_at) where decision = 'observed'`.
The answer holds:

- per tool (`groupBy=tool`, the default) or per server (`groupBy=server`),
  most calls first: the calls, the distinct callers, the first and last
  call, the tool's name at its server, and the server and tool as
  relationships; `filter[server]` narrows it to some servers;
- in `meta`: the range, the totals of calls, distinct callers, tools and
  servers over all groups (distinct callers cannot be summed from the
  groups), and `truncated` when there were more than 1000 groups.

Each group is a `would-be-denials` resource whose id is the tool's or the
server's id. It is an aggregate, so it has no pages.

It is read from the pseudonymised audit log, so it needs
`mcp_gateway.read_audit`. It answers `403` without, since nothing is
hidden by a tenant-wide permission (ADR 0003 §4, docs/api.md rule 8).
Callers are counted by pseudonym or service account id and never named.

**No count by team.** The ticket asks for counts by team. The audit record
holds a pseudonym, not a user, and no team. Grouping by team would mean
resolving pseudonyms to people and their memberships. That is
re-identification without the four eyes of ADR 0003 §3, and a small team
would name its members. The restrictive choice is to leave it out. It can
be revisited with a team recorded at call time and a minimum group size.

### 4. SDK

`@funduslabs/mcp-gateway-sdk` gains `Server.observed`, the observe-mode
shape of `ServerChanges` (exclusive of the other two), the resource
`audit.wouldBeDenials(filter)` and the React hook `useWouldBeDenials`.

## Consequences

- One `PATCH` turns enforcement on or off for a server, and the next call
  on every instance follows it.
- The call path, the list, the catalog and the permission check read the
  server's `observed` column, which they already load or join.
- The console (FUN-94) and the overview (FUN-115) build the "would-be
  denials" card on `GET /v1/would-be-denials`. FUN-83 builds the audit
  records it links to, under the same `read_audit`.
- Counting by team is not possible until a team is recorded with the call.

## Alternatives considered

- **Observe mode in SpiceDB only:** simpler, but switching it off would
  not take effect until the outbox applied the deletion.
- **Observe mode as a command (`POST /v1/servers/{id}/observe`):** state
  changes are attributes (docs/api.md rule 2).
- **Counting by team through the platform:** see §3; it re-identifies
  pseudonymised callers.
- **The count under `/v1/overview/…`:** the overview (FUN-115) aggregates
  several cards; this count is one of them, but it is also the console's
  observe-mode view, and it belongs with the audit data it reads.
