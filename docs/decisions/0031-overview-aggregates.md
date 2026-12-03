# 0031: The overview aggregates of the console's question cards

- Status: accepted
- Date: 2026-12-03
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md),
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §1, §2.7, §3, §4,
  [ADR 0023](./0023-kill-switch.md),
  [ADR 0026](./0026-observe-mode.md) §3,
  [ADR 0030](./0030-audit-api-and-export.md),
  [G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md)

## Context

The console's overview (FUN-97) starts from questions, not menus: "What
was blocked?", "Which clients access which systems?", "What is waiting for
me?", "What would enforcement block?" and "Is anything stopped?". Answering
them from the list endpoints in the browser would page through the audit
log and fetch more than a card shows. FUN-115 asks for aggregates in the
service, pseudonymised, per card only for callers with the matching
permission, and efficient on the audit table at realistic volumes.

## Decision

### 1. Operations

Code first (G-0013), tag `overview`. Each answers one resource whose id is
the tenant's; an aggregate has no pages and emits no event.

| Operation            | Path                       | Card                                | Permission                                                                                                  |
| -------------------- | -------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `getDenialsOverview` | `GET /v1/overview/denials` | What was blocked?                   | `read_audit` (`403` without)                                                                                |
| `getUsageOverview`   | `GET /v1/overview/usage`   | Which clients access which systems? | `read_audit` (`403` without)                                                                                |
| `getPendingOverview` | `GET /v1/overview/pending` | What is waiting for me?             | approvals: `approve_servers`; re-identifications: `reidentify_audit` and `read_audit`, a person             |
| `getStoppedOverview` | `GET /v1/overview/stopped` | Is anything stopped?                | kill switches: `use_kill_switch`; blocked servers: `manage_servers`, `approve_servers` or `use_kill_switch` |
| `listWouldBeDenials` | `GET /v1/would-be-denials` | What would enforcement block?       | `read_audit` (ADR 0026 §3, unchanged)                                                                       |

**No second would-be-denials operation.** `GET /v1/would-be-denials`
already is the aggregate that card needs: per tool or server, most calls
first, with the totals. A copy under `/v1/overview` would be a second
contract for the same numbers.

**Permissions.** The two operations over the audit log need
`mcp_gateway.read_audit` and answer `403` without, like the would-be
denials: a tenant-wide permission hides nothing, and a card of zeros would
claim that nothing was blocked. The other two combine data of several
permissions; each part is `null` when the caller may not read or decide
it, so the console hides that part rather than showing a false zero. A
caller with none of them gets `200` with every part `null`.

**Names.** The ticket allows names of servers and tools, never of people.
A name is the current one, shown only when the caller may read the named
resource (docs/api.md rule 4): servers and tools to holders of any console
permission, virtual servers to holders of `manage_servers`; otherwise, and
for a removed one, it is `null` and the id remains. An auditor with only
`read_audit` therefore sees ids, as the audit API shows them.

### 2. What was blocked

The records with `decision = 'denied'` in `[filter[from], filter[to])`, the
range rules of ADR 0026 §3 (default the last seven days, at most 92,
milliseconds at most; `400` otherwise; usage at most 31, section 6): the totals of calls, distinct
callers (`people`, by pseudonym or service account), tools and servers;
per reason of ADR 0003 §1; and the ten servers and the ten tools with the
most denials, with `truncated` when there were more. A call refused before
the gateway knew a server (an unknown tool) counts in the totals and its
reason, not under a server.

### 3. Which clients access which systems

All calls in the range, whatever their decision: the totals, and the ten
servers and the ten virtual servers with the most calls, each with its
distinct callers, its denied calls and its calls observe mode let through.

**Not per MCP client.** The ticket asks for calls "by MCP client". ADR 0003
§2.7 keeps the client out of every audit read, because a client with a
single user names that user, and ADR 0030 refused a filter by client for
the same reason. The virtual server, the endpoint a client is set up with,
answers the card's question without that risk. Counting by a client
category the platform controls is the revision ADR 0003 §2.7 names.

### 4. What is waiting for me

- **Approvals:** the open approval requests of servers and of tools, each
  with the oldest `createdAt`, for a holder of `approve_servers`, which
  `server#approve` requires (ADR 0001 §2). Server approvals have no
  four-eyes rule (ADR 0009), so the caller's own requests count.
- **Re-identifications:** the requests in `requested` that another person
  asked for, for a person with `reidentify_audit` and `read_audit`
  (ADR 0003 §3.2); the requester's own request never waits for them.

Who asked, the reasons and the pseudonyms are not shown; the card links to
the lists.

### 5. Is anything stopped

- **Kill switches in effect** (`active` or `releasing`, until SpiceDB
  confirmed the release; ADR 0023), counted per scope, with the ten newest
  of a server or a tool by id, name, status and `triggeredAt`.
- **Blocked servers:** how many, and the ten most recently changed by id
  and name.

Kill switches of a person are only counted, never listed, since the
person is their target. No reason is shown, of a kill switch or a block:
it is free text and may name a person. The lists hold both.

### 6. Efficiency on the audit table

Each aggregate over the audit log is one statement with `grouping sets`,
so totals and groups count the same records, and a window function keeps
only the top groups of each set. Distinct callers are counted per group in
the same statement, since they cannot be summed from groups.

- Denials run on a new partial index
  `audit_record_denials (tenant_id, started_at) where decision = 'denied'`,
  like `audit_record_observed` of ADR 0026, so they read only the denied
  records of the range.
- Usage reads every call of its range on
  `audit_record_started_at (tenant_id, started_at)`. It counts per server,
  virtual server and caller first and rolls that up with the grouping
  sets; counting distinct callers in the grouping sets directly sorted
  every record once per set and took five times as long.

Measured on PostgreSQL 18 with 400,000 calls in seven days for one tenant
and another tenant beside it
([`bench/overview-queries`](../../bench/overview-queries/REPORT.md)):
denials take about 40 ms, usage about 570 ms for seven days and 57 ms for
one. Usage grows linearly with the calls in its range, so its range is
capped at **31 days**; denials, which read only denied records through
their partial index, keep the 92 days of the would-be denials.

## Consequences

- The console's overview (FUN-97) calls four operations plus
  `GET /v1/would-be-denials`, through the SDK's `overview` resource and its
  hooks.
- Migration 0016 builds `audit_record_denials` with a plain
  `CREATE INDEX` at start, as the migration of observe mode built
  `audit_record_observed`: the migrator runs each migration in a
  transaction, where `CREATE INDEX CONCURRENTLY` is not allowed. While it
  builds, writes to `audit_record` wait, so calls of replicas still running
  wait too; the build grows with the table. An installation with a large
  audit log upgrades in a quiet period, or creates the index beforehand
  with `CREATE INDEX CONCURRENTLY audit_record_denials …` (the statement of
  the migration); the migration uses `IF NOT EXISTS` and then does nothing.
- Decisions taken as the more restrictive option and open to revision: no
  count by client; names only to callers who may read the named resource;
  no reasons and no persons in the stopped card; `403` rather than an
  empty aggregate without `read_audit`; usage at most 31 days.

## Alternatives considered

- **Pre-aggregated counters per hour:** constant time at any volume, but a
  second write on the call path, and distinct callers cannot be summed
  from hourly rows without a sketch (HyperLogLog), which counts only
  approximately. Revisit if the measured times stop holding.
- **Counting in the browser from the list endpoints:** slow, and it moves
  more data, pseudonyms included, than a card shows.
- **One `GET /v1/overview` with every card:** one request, but every card
  would wait for the slowest and need the union of all permissions.
