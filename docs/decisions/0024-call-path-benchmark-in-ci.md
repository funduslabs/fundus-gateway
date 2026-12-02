# 0024: The benchmark of the call path in CI, and the gap to the target

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0004](./0004-call-path-capacity-and-event-delivery.md) §3, §5, §7,
  [ADR 0007](./0007-gateway-image-and-open-source-bundle.md),
  [ADR 0020](./0020-call-path-authorisation.md),
  [ADR 0021](./0021-client-setup-and-sign-in-end-to-end.md) §5, §6,
  [ADR 0022](./0022-audit-write-path.md)
- Evidence: CI runs of the workflow `Benchmark` on 2026-12-02, the last one
  [46983108620](https://github.com/funduslabs/fundus-mcp-gateway/actions/runs/46983108620)

## Context

The 1.0 target is under 20 ms p95 and 50 ms p99 added latency at 500
calls/s per gateway instance, scaling horizontally, including event delivery
(README). ADR 0004 made a CI benchmark (FUN-92) the gate, started from the
spike's harness, which measured a stand-in for the gateway. The gateway's
call path is now real: the MCP endpoint (ADR 0015), forwarding (ADR 0017),
authorisation per call (ADR 0020) and the audit record with one event per
call (ADR 0022), and the bundle runs the real images (ADR 0007).

Open were: what the benchmark runs against, what fails it, how it fits
the CI budget (GitHub Actions minutes ran out once), what runner it needs,
and what to do while the target is not met. The ticket says: green on
main at the target, or the gap and the follow-up documented.

## Decision

1. **Against the bundle, with the real images.** `deploy/e2e/benchmark`
   (in the end-to-end package, reusing its first run of the bundle) runs
   `fundus-platform` and the gateway image of the commit with
   `e2e/benchmark/compose.yaml`: a fast stub MCP server, the tenant's
   webhook receiver subscribed to `mcp_gateway.*`, SpiceDB on a PostgreSQL
   cluster of its own (ADR 0004 §3) and `pg_stat_statements` on both
   clusters. The client is an MCP client with an OAuth access token from
   the platform (registration, authorization code with PKCE, consent),
   calling the MCP URL of the client setup through the platform proxy. The
   spike's harness is removed; its report and results stay as ADR 0004's
   evidence.
2. **Scenarios and measure.** oha at a fixed rate with latency correction,
   64 connections, 10 s warm-up and a 30 s window: `direct` `tools/call`
   and `tools/list` (the stub, the baselines), `tools/list` and
   `tools/call` at 500/s against one instance, then the gateway scaled to
   two (the platform restarted so that both get connections), `direct` and
   `tools/call` at 1,000/s. Added latency is a percentile minus the
   `direct` percentile of the same method and rate. Each scenario records
   CPU per call by service and by gateway instance, SQL statements per call
   by database role, SpiceDB's cache counters and, every second, the
   queues between a call and its webhook (the gateway's outbox, the
   platform's outbox and its webhook deliveries). CPU and statements are
   counted over the window and divided by its calls: estimates that
   include the background work running meanwhile (outbox dispatchers,
   webhook workers), not a cost per request in isolation.
3. **What fails it.** Per scenario through the gateway: added p95 or p99
   not below the thresholds (compared unrounded); an answer other than
   `200`; fewer than 98 % of the offered rate answered `200` per second
   (aborted calls do not count); a baseline that is not itself a valid
   measurement by the same rules; in the horizontal check, an instance
   that answered less than half its share of the MCP requests (counted in
   each instance's access log). For `tools/call` also: answered calls and
   succeeded audit records of the virtual server that differ by more than
   the load generator's connections (oha has no request ids, so up to one
   call per connection can straddle each end of the window; a call it gave
   up is `cancelled`, ADR 0022 §1.3, and may not exceed the aborted calls);
   once the queues drained, reconciled by the audit record id each event
   carries: an event the platform did not receive exactly once, an event
   that never reached the receiver or reached it, by the receiver's own
   unrounded arrival time, later than `BENCH_DELIVERY_BOUND` (60 s) after
   the window, an event delivered twice; and queues that grew during the
   window by more than two seconds of calls, or whose samples do not cover
   the window from its first to its last seconds, so delivery that does not
   keep up fails even when it drains later (ADR 0004 §7). The verdicts
   have fixture tests (`benchmark/report.test.ts`, run by `pnpm test`).
   Queues that do not drain after a scenario are left as they are and
   reported; the next scenario's checks are relative to its start. The
   summary says "target met" or "target missed" only for a run that
   finished every scenario at 500 calls/s; a run that ended early is
   "incomplete", a run at another rate a "diagnosis".
4. **What the benchmark configures beyond the bundle**, each to measure the
   call path rather than a limit of one client:
   - plain HTTP to the stub and the receiver (`upstream.allowHttp`,
     `webhooks.allowHttp` and the receiver's fixed address);
   - the platform's request limits per client address and the proxy's per
     tenant and per credential raised out of reach; their counters still run
     on every request. One load generator with one token is one client;
   - the relationship changes the platform refuses for their wildcard
     subjects (a server's approval, ADR 0021 §6) are claimed in the
     gateway's outbox of the benchmark's tenant, written to SpiceDB directly
     as the platform would apply them, and marked processed; a refusal for
     any other reason fails the run. Test setup only, before any load; it
     goes when the platform accepts wildcard subjects.
5. **When it runs.** Only on main: every weekday night (skipped when a
   scheduled run finished every scenario for the commit, whatever its
   verdict: it left the artifact `benchmark-complete`) and on demand with
   rate and duration as inputs (a lower rate is a diagnosis, not the
   target); never on pull requests. A run takes about 7 minutes of a
   runner and tears the bundle down at the end. Results and a summary are the job summary and the artifact
   `benchmark-results` (90 days); the trend of the last ten results,
   with their outcome and the statements and CPU per `tools/call`, is built from those
   artifacts in the job summary. The workflow is separate from
   `CI`, so a missed target does not block a release.
6. **The runner is a repository variable.** `BENCHMARK_RUNNER` names a
   larger runner's label (for example `blacksmith-16vcpu-ubuntu-2404-arm`);
   without it the job runs on the repository's standard runner,
   `blacksmith-2vcpu-ubuntu-2404-arm` (2 vCPUs, as every CI job). Sizing for
   the target, from
   the CPU per call below and ADR 0004's estimate of the platform: at least
   16 vCPUs for the 500/s check and 32 for the horizontal check at
   1,000/s, every container of the bundle and the load generator sharing
   them. Until such a runner is configured, the job measures the standard
   runner, fails, and its trend is a regression signal for cost per call
   (statements and CPU per call), not for the latency target.

## Results and the gap

On a 2-vCPU runner (GitHub's `ubuntu-latest` for a private repository,
x64, before CI moved to Blacksmith; 2 platform replicas, one and then two
gateway instances), run 46983108620:

| Scenario      | Offered/s | Achieved/s | Added p50 / p95 / p99 ms | Every call audited and delivered | Queues during the window |
| ------------- | --------- | ---------- | ------------------------ | -------------------------------- | ------------------------ |
| tools/list    | 500       | 58         | 14,085 / 25,558 / 26,443 | –                                | –                        |
| tools/call    | 500       | 46         | 14,048 / 25,930 / 26,916 | yes, 1,375, last after 23 s      | grew by 1,281            |
| tools/call x2 | 1,000     | 38         | 15,043 / 27,619 / 28,714 | yes, 1,148, last after 17 s      | grew by 1,022            |

The runner saturates at about 50 calls/s; latency above that is queueing,
so the latency target cannot be judged on it. Per `tools/call`:

| Measure                                     | Value                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ |
| SQL statements, gateway (`mcp_gateway_app`) | 34, plus 5 of the erasure journal and 1 of `mcp_gateway_owner`; `tools/list`: 19           |
| SQL statements, platform (`platform_app`)   | 18 (proxy, evaluation, event intake, webhook delivery)                                     |
| SQL statements, SpiceDB's cluster           | 2.9                                                                                        |
| SpiceDB cache hits                          | 99 % (27,858 hits, 308 misses) on its own cluster                                          |
| CPU, window estimates on a saturated runner | platform 10.5 ms, PostgreSQL 13 ms, gateway 9.6 ms, SpiceDB 3.4 ms + its PostgreSQL 1.4 ms |
| Event lag, `tools/call`                     | p50 28 s, p99 35 s; the gateway's outbox held 1,695 events at the window's end             |

What the numbers say, beyond the runner:

1. **Event delivery does not keep up** even at 46 calls/s: the gateway's
   outbox grew all through the window and drained at about 80 events/s
   only after the load stopped. This is ADR 0004 §2: the batched intake
   (`POST /events` with many events) and concurrent batch delivery in
   `@funduslabs/events-server` are still missing.
2. **The gateway runs 34 statements per call** for the audit write path
   of ADR 0022 (the `in_flight` record and its deadline, the pseudonym,
   the final record and the outbox row in a second transaction, the tool's
   resolution), against 5–8 in the spike's stand-in, and 19 for a
   `tools/list`. Statement counts do not depend on the machine, so this is
   the gateway's largest cost per call that it controls.
3. **The proxy's default limits are below the target.** A tenant gets 6,000
   requests a minute through the proxy (100/s), a credential 600 (10/s)
   and a client address 600: one agent with one token is limited to 10
   calls/s. An installation sized for 500 calls/s per tenant must raise
   them.
4. **SpiceDB on its own cluster** keeps its caches (99 % hits, 2.9
   statements per call), as ADR 0004 §3 expected; the bundle itself still
   shares the cluster.

## Follow-ups

- A larger runner for the benchmark, named in `BENCHMARK_RUNNER`
  (organisation setting; costs minutes at a higher rate, so nightly only).
- Batched event intake in the platform and batch delivery in
  `@funduslabs/events-server`, then the gateway's dispatcher (ADR 0004 §2);
  blocking for the target "including event delivery".
- Fewer statements per `tools/call` in the gateway's audit write path and
  per `tools/list`, without giving up ADR 0002 §8's two writes.
- Sizing guidance and the proxy's rate limits for 500 calls/s in the
  bundle's README and the Helm chart.
- SpiceDB on a PostgreSQL cluster of its own in the bundle (ADR 0004 §3).
- Wildcard subjects in the platform's relationship API (ADR 0021 §6); then
  the benchmark stops writing to SpiceDB itself.
- `full` against `atLeastAsFresh` (ADR 0004 §5) is not measured: the
  gateway's consistency is fixed in code (ADR 0020). It is measured once a
  setting exists, on the larger runner.

## Consequences

- A regression in cost per call shows in the trend of every run; a
  regression in latency only on a runner that can carry the target.
- The job is red until the follow-ups land and a larger runner is set;
  the job summary says why in its failed checks.
- About 7 minutes on weekday nights when main changed, plus runs on
  demand: about 150 minutes a month on the standard runner.
- The benchmark depends on the bundle's layout (fixed subnet, port 3000),
  so it cannot run beside another copy of the bundle on one machine.

## Alternatives considered

- **Run it on every push to main or on pull requests:** with several
  merges a day it would cost thousands of minutes a month and block
  nothing that a nightly run does not catch a day later.
- **A lower rate on the standard runner as the gate:** it would turn green
  without saying anything about the target; the trend of statements and CPU
  per call already catches regressions there.
- **A load generator in Node:** it would compete for the same two cores
  and has no latency correction; oha is a single static binary, pinned by
  checksum.
- **Many users and tokens instead of raising the limits:** closer to real
  traffic, but needs one sign-in per user through mail codes; the limits'
  counters run either way, which is the cost that matters here.
- **Keep the spike's stand-in:** it measured a gateway that no longer
  exists (5–8 statements per call instead of 34).
