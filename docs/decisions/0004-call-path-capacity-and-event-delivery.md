# 0004: Call path capacity and event delivery

- Status: proposed
- Date: 2026-12-02
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §8,
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §5.3, §9.4,
  [ADR 0001](./0001-access-model-and-spicedb-schema.md) §2, §3, §8,
  [ADR 0002](./0002-mcp-proxy-design.md) §4, §8,
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md)
- Evidence: spike FUN-47, [report](../../bench/proxy-latency/REPORT.md)

## Context

The README sets the 1.0 target: under 20 ms p95 and 50 ms p99 added latency
at 500 calls/s per gateway instance, scaling horizontally, including event
delivery. Every `tools/call` passes the platform proxy (token, license,
`mcp_gateway.use`, platform JWT), one uncached `POST /authz/evaluations`
(ADR 0001 §3, `full` consistency per ADR 0001 §8), the audit writes of
ADR 0002 §8 and one `FundusEvent` through the outbox (ADR 0003).

The spike benchmarked this path with service-platform and a stand-in for
the gateway on a shared, heavily loaded development machine. Its latency
numbers are indicative only; its CPU and statement counts per call are
robust. It found:

1. The gateway's outbox delivered about 20–35 events/s to the platform
   through one sequential dispatcher in this setup, whatever the call rate.
   With one event per audited call, delivery fell behind at 100 calls/s.
2. SpiceDB shares PostgreSQL with the platform and the gateway in a simple
   installation. Its revisions are snapshots of the whole cluster, so the
   gateway's own writes make `full` checks miss SpiceDB's caches: measured
   back to back with both clusters instrumented, SpiceDB ran 32–46 SQL
   statements per call instead of 2–3 and used 2.5 times the CPU.
3. The platform spends 4–6 ms of CPU per checked call (proxy and
   evaluation), so one platform process saturates at about 250 checked
   calls/s.
4. The platform refuses wildcard subjects in `PATCH /authz/relationships`,
   which ADR 0001 §2 writes for `approved`, `blocked` and `observed`.

## Decision

1. **The call path stays as designed:** platform proxy, platform JWT,
   one uncached evaluation batch per call, audit and event in one
   transaction. Nothing measured points at these choices; the costs are in
   how the parts are run and delivered.
2. **Events of the call path are delivered in batches.** The gateway's
   outbox delivers its events to the platform in batches and several
   batches at once, so delivery keeps up with the call rate; FUN-92
   validates that it does. This needs a
   batch form of the platform's event intake (`POST /events`, G-0012 §5.3)
   and batch delivery in `@funduslabs/events-server`. Both are proposed as
   a global ADR in the workspace and built in fundusstack before FUN-78
   claims the target. Until then FUN-78 keeps one outbox message per event;
   the event stays one `FundusEvent` per audited call (aggregating calls
   into one event was rejected, see below).
3. **SpiceDB gets its own PostgreSQL** in the open-source deploy bundle
   and in the CI benchmark (FUN-92). An installation may share the server
   but not the cluster.
4. **The target is per gateway instance with the platform scaled to it.**
   Sizing guidance for the README and `deploy/`, as a planning estimate
   until FUN-92 confirms it: about 5 ms of platform CPU per checked call
   (so at least 3–4 platform cores per 500 calls/s) and a gateway instance
   of two or more cores. The platform reduces its
   statements per proxied call (one query for token, user and license, the
   tenant kept in memory briefly), tracked in fundusstack.
5. **Consistency stays `full`** as ADR 0001 §8 decides, including that
   rule's prerequisite for switching to ZedTokens: the platform must apply
   freshness for its own membership writes. The spike did not measure
   whether `full` fits the target once SpiceDB has its own cluster. FUN-92
   measures `full` against `atLeastAsFresh`, and the result decides how
   urgent the switch is.
6. **Wildcard subjects** in `PATCH /authz/relationships` for relations a
   product fragment declares with wildcards are a prerequisite of ADR 0001
   and are requested from fundusstack; ADR 0001 is not changed.
   _Superseded on 2026-12-03:_ ADR 0001 is amended instead, and the
   gateway writes no wildcard subjects; the platform keeps refusing them.
7. **FUN-92 is the gate.** It runs on a dedicated runner, starts from the
   spike's harness (`bench/proxy-latency`), includes the pseudonym lookup
   and the event `audience` of ADR 0003, and records CPU and SQL
   statements per call, successful and aborted calls, SpiceDB cache hits,
   and event delivery lag and backlog over time next to latency. It fails
   when delivery lag or backlog grows over the run.

## Consequences

- FUN-78 can be built now, but meets the target "including event delivery"
  only after the batch intake lands in the platform and
  `@funduslabs/events-server`.
- Installations need more platform capacity than gateway capacity; the
  deploy bundle and the README state the ratio.
- The bundle runs a second PostgreSQL cluster (or a separate instance) for
  SpiceDB.
- The spike's numbers are not a baseline for regressions; FUN-92's are.
- `bench/proxy-latency` is a throwaway harness outside the workspace
  packages; it is removed or replaced when FUN-92 lands.

## Alternatives considered

- **Cache authorisation results in the gateway.** It would cut the largest
  step of the gateway's share, but a kill switch or revoked grant would not
  take effect on the next call (ADR 0002 §4.1: never cached). Rejected.
- **One event per batch of calls instead of one per call.** Fewer events,
  but an audited call would no longer be one `FundusEvent`, which the audit
  trail and SIEM subscribers rely on (ADR 0003). Rejected; batching the
  delivery keeps the events and fixes the throughput.
- **Deliver call events from the gateway directly to subscribers**, past
  the platform. It would bypass the platform's tenant webhooks and their
  filtering (G-0012 §9.4). Rejected.
- **Accept the measured numbers and lower the target.** Premature: the
  machine was overloaded, and every bottleneck found has a known fix.
