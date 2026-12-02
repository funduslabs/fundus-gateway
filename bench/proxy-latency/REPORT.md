# Report: platform proxy plus a SpiceDB check per call (spike FUN-47)

**Question.** Can an MCP `tools/call` pass the platform proxy (token,
license, `mcp_gateway.use`, JWT), an uncached SpiceDB check in the gateway,
an audit write and one event, and stay under **20 ms p95 and 50 ms p99
added latency at 500 calls/s per gateway instance**?

**Short answer.** Not as built today. This machine cannot answer the latency
question either way. What it does show is the cost of each call, where that
cost goes, and three bottlenecks that must change before the target is
reachable:

- Event delivery through one sequential dispatcher reached only about
  20–35 events/s here.
- SpiceDB loses its caches when it shares a PostgreSQL cluster with
  writers.
- The platform spends about 4–6 ms of CPU per checked call, so it needs
  several replicas per gateway instance.

**Recommendation: proceed with the architecture** (proxy, platform JWT,
uncached check per call, outbox) and make the changes in
[Recommendation](#recommendation). ADR
[0004](../../docs/decisions/0004-call-path-capacity-and-event-delivery.md)
records them. FUN-92 (benchmark in CI, on a dedicated runner) is the gate.

## Setup

Harness and how to run it: [README.md](./README.md). The pieces:

- **Platform:** service-platform from fundusstack `main` at `0eba998`, one
  Node process, `tenancy.mode: single`, response validation off.
- **Gateway stand-in:** the gateway's call path, built on the published
  `@funduslabs/server` (`createPlatformJwtVerifier`),
  `@funduslabs/platform-sdk` (`authz.evaluate`, product credentials) and
  `@funduslabs/events-server` 0.2.0 (outbox and dispatcher).
- **Around it:** a stub upstream and a webhook receiver, with PostgreSQL 18,
  SpiceDB 1.57 (PostgreSQL datastore), Valkey and Mailpit in Docker.

Load comes from oha at a fixed rate with latency correction, over 64
connections. Each scenario gets a 10 s warm-up and a measured window of 60 s
(30 s in runs 3–4).

Every call is `POST /api/mcp-gateway/mcp/vs_bench` with a personal access
token. Checked calls evaluate the batch of ADR 0001 §3 (`gateway#admitted`,
`tool#admit`, `tool#call`) with `full` consistency unless noted. The schema
is the fragment of ADR 0001 §2, except that `approved` takes plain subjects
instead of `user:*` (see finding 6).

**What the stand-in leaves out.** It writes the caller's user id into the
audit row and the event instead of a pseudonym. So the figures exclude:

- the pseudonym assignment lookup (ADR 0003 §2);
- the audit-reader `audience` on the call event, which makes the platform
  publish it to Valkey for realtime delivery (G-0012 §9.2).

Both add work per call. FUN-92 should include them.

| Run                                                                           | What                                                                                                                      |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [1-main](./results/1-main/results.json)                                       | all seven scenarios at 100, 250 and 500 calls/s                                                                           |
| [2-profile](./results/2-profile/results.json)                                 | `direct`, `proxy`, `authz` at 100/s with the platform under `--cpu-prof` ([profile.txt](./results/2-profile/profile.txt)) |
| [3-spicedb-own-postgres](./results/3-spicedb-own-postgres/results.json)       | `direct`, `authz`, `audit`, `outbox` at 100/s, SpiceDB on a PostgreSQL cluster of its own, both clusters instrumented     |
| [4-spicedb-shared-postgres](./results/4-spicedb-shared-postgres/results.json) | the same scenarios right after run 3, SpiceDB on the shared cluster                                                       |

Runs 3 and 4 used the harness after review fixes (see "Measurement method").
Runs 1 and 2 used the first version.

### Machine and load: read every latency below as indicative

|         |                                                                                                                                                                                                                                                                                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Machine | Apple M1 Max, 10 cores, 32 GB, macOS (Darwin 25.6), Node.js 25.3                                                                                                                                                                                                               |
| Docker  | Docker Desktop 24.0.2, one VM with **5 CPUs and 8.7 GB** for every container on the machine                                                                                                                                                                                    |
| Load    | About 10 other coding agents ran builds and Testcontainers suites at the same time: 1,400–1,450 processes and **load average 15–290 on 10 cores** during the runs (recorded per scenario in `loadBefore`/`loadAfter`). Other agents' PostgreSQL containers ran in the same VM. |

The benchmark's processes often waited for a core. That stretches the tails
(p95/p99) by up to seconds. Latency also moved between runs with the same
settings: `proxy` at 100/s had a p95 of 611 ms in run 1 and 1,006 ms in
run 2, and `authz` in run 3 had a spike that run 4 did not.

So the latency numbers show orders of magnitude and saturation points; they
cannot be compared with the target. Two measures depend far less on the
contention and carry the conclusions:

- **CPU time per call**: CPU seconds of each process over the window,
  divided by the calls finished;
- **SQL statements per call**.

Container CPU comes from `docker stats` samples in an overcommitted VM and is
the least reliable figure.

### Measurement method and its limits

- **Added latency** is a scenario's percentile minus the `direct`
  percentile at the same rate in the same run. That is a difference between
  two distributions, not the overhead of each call. oha's percentiles also
  leave out calls it aborted at the end of the window (`aborted`, at most 64
  per window).
- **CPU per call.**
  - Runs 3–4 measure process CPU from just before the load starts to just
    after it ends, and divide by the calls the stand-in finished (aborted
    client requests included, since the servers still did the work). The
    completion count and the SQL counters were still read a moment later
    than the CPU times; the harness now reads all three at the same moment.
  - Runs 1–2 started the window a few milliseconds after the load and ended
    it after one more `docker stats` sample (up to ~2 s of a 60 s window).
    They also divided by oha's rate, which counts aborted calls (at most 64
    per window). The windows of runs 1–2 therefore differ from those of
    runs 3–4 by a few seconds.
  - The capacity figures below are estimates for planning, not
    measurements to size an installation with.
- **Event delivery.**
  - Runs 3–4 compare the number of events the stand-in committed with the
    number of distinct ids the receiver got. Matching counts do not prove
    that every id arrived (one missing and one stray event would cancel
    out). The harness now reconciles the ids themselves (`missing`,
    `unexpected`) and waits for calls still in flight before a reset;
    runs 3–4 predate that.
  - Run 1 compared deliveries with HTTP answers instead. Calls that oha
    aborted still committed their event, which is why run 1's `adr` at 500/s
    shows 4,930 deliveries for 4,904 answers.
  - Run 1's drain waited only for `pending` webhook deliveries, not for
    `failed` ones awaiting a retry; runs 3–4 wait for both.
  - Queues still full after the drain wait were deleted. Run 1 therefore
    cannot say whether every event would have arrived, only that none
    arrived twice.

## Results

### Latency and throughput (run 1)

Added latency is the scenario's percentile minus `direct` at the same rate
(`direct`: p50 0.2–0.3, p95 0.8–1.5, p99 2.8–4.5 ms).

| Scenario         | 100/s: +p50 / +p95 / +p99 ms             | 250/s: achieved, +p50 | 500/s: achieved, +p50 |
| ---------------- | ---------------------------------------- | --------------------- | --------------------- |
| `proxy`          | 28 / 611 / 1,072                         | 250/s, 35 ms          | **399/s**, 4.8 s      |
| `authz`          | 63 / 1,217 / 1,565                       | **219/s**, 1.5 s      | **241/s**, 13 s       |
| `authz-minimize` | 46 / 1,181 / 1,565                       | 203/s, 6.2 s          | 215/s, 17 s           |
| `audit`          | 13,760 / 16,676 / 16,837 (72/s achieved) | 184/s, 10 s           | 153/s, 24 s           |
| `outbox`         | 5,419 / 12,027 / 13,039 (79/s achieved)  | 161/s, 13 s           | 165/s, 20 s           |
| `adr`            | 572 / 1,292 / 1,510                      | 147/s, 14 s           | 83/s, 21 s            |

Once the offered rate exceeds what a scenario achieves, the queue grows for
the whole window and latency is measured in seconds. No scenario with a
check reached 250 calls/s on this machine.

At 100/s in runs 3 and 4 (load 17–62), the added latency was:

| Run, scenario                    | +p50 / +p95 / +p99 ms |
| -------------------------------- | --------------------- |
| 3, `audit` (SpiceDB own cluster) | 47 / 185 / 279        |
| 3, `outbox`                      | 54 / 148 / 266        |
| 4, `authz`                       | 31 / 580 / 1,014      |
| 4, `audit` (shared cluster)      | 80 / 553 / 857        |
| 4, `outbox`                      | 91 / 210 / 348        |

### Where the time goes inside the gateway stand-in (ms, p50 / p95)

| Step                                 | run 3, 100/s, own cluster (`audit`, `outbox`) | run 4, 100/s, shared cluster | run 1, 250/s      |
| ------------------------------------ | --------------------------------------------- | ---------------------------- | ----------------- |
| JWT verification (JWKS cached)       | 0.2 / 0.8–0.9                                 | 0.2–0.3 / 1.1–1.8            | 0.3–0.8 / 1.2–3.3 |
| `POST /authz/evaluations` (3 checks) | 16–18 / 52–61                                 | 12–35 / 82–180               | 102–165 / 200–251 |
| audit attempt row (`adr` only)       | –                                             | –                            | 12 / 29           |
| forward to the upstream              | 0.5 / 1.3–1.7                                 | 0.5–0.6 / 1.8–2.7            | 0.5–1.0 / 1.4–4.1 |
| commit: audit row                    | 4.0 / 14                                      | 5.5 / 19                     | 8.1 / 21          |
| commit: audit row + outbox row       | 6.4 / 18                                      | 8.5 / 22                     | 16 / 41           |

Run 3's `authz` scenario is left out of its column: the evaluation took
95 / 550 ms there during a load spike. The authorisation round trip
dominates the gateway's share. JWT verification
and forwarding are negligible. The outbox row adds about half to the commit
time: one more `insert` of a JSON payload in the same transaction. The order
of ADR 0002 §8 (`adr`: an attempt row before forwarding, then the final state
and outbox row after) adds one transaction per call.

### CPU per call, in milliseconds

Run 1 at 250 and 500/s, where background work is spread over many calls:

| Scenario | platform | gateway stand-in | PostgreSQL (one cluster for all) | SpiceDB |
| -------- | -------- | ---------------- | -------------------------------- | ------- |
| `proxy`  | 2.6–3.2  | 0.4–0.5          | 1.9–2.4                          | 1.1–1.5 |
| `authz`  | 4.0–4.3  | 1.0              | 3.1–3.2                          | 2.9–3.0 |
| `audit`  | 4.1–4.3  | 1.2–1.3          | 6.3–7.4                          | 5.3–6.9 |
| `outbox` | 4.3      | 1.4              | 8.0–8.6                          | 5.9–6.2 |
| `adr`    | 4.3–5.0  | 1.7–1.9          | 9.8–13.2                         | 7.1–9.2 |

Runs 3 and 4 at 100/s, the corrected method; background work weighs more at
this rate:

| Run, scenario        | platform | gateway | PostgreSQL (shared) | SpiceDB's own PostgreSQL | SpiceDB |
| -------------------- | -------- | ------- | ------------------- | ------------------------ | ------- |
| 3 (own), `authz`     | 5.4      | 1.5     | 3.4                 | 1.0                      | 4.0     |
| 3 (own), `audit`     | 5.4      | 2.0     | 3.5                 | 1.1                      | 4.0     |
| 3 (own), `outbox`    | 6.4      | 2.3     | 6.7                 | 1.1                      | 4.1     |
| 4 (shared), `authz`  | 5.3      | 1.4     | 4.1                 | –                        | 4.6     |
| 4 (shared), `audit`  | 5.1      | 1.6     | 10.2                | –                        | 10.3    |
| 4 (shared), `outbox` | 6.3      | 2.2     | 15.2                | –                        | 11.8    |

At 500/s in run 1, the platform process ran at 96–102 % of one core in
`proxy` and `authz`, so it was the bottleneck there. With database writes,
the platform ran at 41–71 %, and SpiceDB and PostgreSQL were the bottleneck
(see finding 3).

### SQL statements per call (`pg_stat_statements`)

| Scenario | platform  | gateway | SpiceDB, shared cluster (runs 1, 4) | SpiceDB, own cluster (run 3) |
| -------- | --------- | ------- | ----------------------------------- | ---------------------------- |
| `proxy`  | 10.1      | 0       | 0.7–1.0                             | –                            |
| `authz`  | 15.2      | 0       | 1.5–2.8                             | 2.3                          |
| `audit`  | 15.2      | 4.2–4.4 | 16–32                               | 2.7                          |
| `outbox` | 16.0–24.5 | 5.3–7.8 | 19–46                               | 2.7                          |
| `adr`    | 16.1–17.4 | 9.3–9.7 | 25–35                               | –                            |

The proxy's 10 statements are four `select`s (tenant, token, user, license)
and two transactions (`begin`, `set_config`, `commit`). Each takes 0.02–0.04
ms inside PostgreSQL. The evaluation adds five more: tenant and user again,
and one more transaction. These statements cost round trips and work in
Node, not PostgreSQL time.

The platform's count in `outbox` rises with event intake and webhook
delivery, which run in the same window.

### Event delivery

Each `outbox` and `adr` call commits one event, which then takes this path:

1. The stand-in's dispatcher (`@funduslabs/events-server`, one replica,
   batch size 20) posts it to `POST /events`.
2. The platform's outbox schedules the webhook delivery.
3. The platform's webhook worker posts it to the receiver.

| Run, rate                        | events             | delivered | duplicates | lag p50 / p95 | delivered ÷ (window + drain) |
| -------------------------------- | ------------------ | --------- | ---------- | ------------- | ---------------------------- |
| 3, `outbox` 100/s (30 s + 58 s)  | 2,999 committed    | 2,999     | 0          | 36 s / 56 s   | 34/s                         |
| 4, `outbox` 100/s (30 s + 68 s)  | 2,997 committed    | 2,997     | 0          | 36 s / 59 s   | 30/s                         |
| 1, `outbox` 100/s (60 s + 180 s) | 4,675 HTTP answers | 4,176     | 0          | 147 s / 188 s | 17/s                         |
| 1, `outbox` 500/s (60 s + 180 s) | 9,815 HTTP answers | 5,378     | 0          | 114 s / 198 s | 22/s                         |

In runs 3–4 the counts matched and no id arrived twice, but events arrived
up to a minute late.

Observed throughput in this setup was about **20–35 events/s**, whatever the
offered rate. When the drain wait ended in run 1, the backlog sat in the
gateway's outbox (520–4,429 messages), while the platform's outbox and
webhook queues held at most 28. That points at the gateway's dispatcher as
the bottleneck. It delivers one
message at a time, and each message costs:

- a lease confirmation;
- one HTTP request with a full platform transaction behind it;
- an update.

The fix proposed below (batches, delivered concurrently) is a hypothesis
that FUN-92 must confirm. These aggregate lag percentiles cannot show
whether lag grows during a run, so FUN-92 needs lag and backlog over time.

## Bottlenecks and costs

1. **Event delivery (blocking).** With one event per call, a single
   sequential dispatcher fell behind at 100 calls/s here. The target
   "including event delivery" (README, FUN-92) needs:
   - batches, with many events per `POST /events`;
   - concurrent delivery.

   Both change the platform API and `@funduslabs/events-server`.

2. **Platform CPU per call.** The proxy alone costs 2.6–3.2 ms. With the
   evaluation it is 4–6 ms, since the gateway's evaluation also goes through
   the platform. One platform process therefore tops out at about 250
   checked calls/s (measured: 241/s), and it should run well below that for
   low latency.

   **Planning estimate: at 500 calls/s, at least 3–4 platform cores per
   gateway instance.** That is horizontal scaling as designed (G-0011), but
   it has to be planned for.

   The platform's busy time in run 2 breaks down as:
   - database access (Drizzle query building and the postgres driver): 28 %;
   - outgoing HTTP (`fetch` for the forward and the SpiceDB HTTP API): 12 %,
     plus 5 % for web streams;
   - garbage collection: 4 %;
   - Valkey (rate limit counters): 2 %;
   - JWT signing (jose, RS256): 1.4 %, which is negligible.

3. **SpiceDB sharing a PostgreSQL cluster with writers.** SpiceDB's
   revisions are snapshots of the whole cluster. Once the gateway writes
   audit rows or outbox messages, a `full` check almost always sees a new
   revision and misses SpiceDB's caches. Runs 3 and 4 measured this back to
   back, both clusters instrumented:

   |                                               | SpiceDB on its own cluster | SpiceDB on the shared cluster       |
   | --------------------------------------------- | -------------------------- | ----------------------------------- |
   | SpiceDB statements per call                   | 2.3–2.7 in every scenario  | 2.8 without writes, 32–46 with them |
   | SpiceDB CPU per call                          | 4.0 ms                     | 10.3–11.8 ms                        |
   | PostgreSQL CPU per `audit` call, all clusters | 4.5 ms                     | 10.4 ms                             |

   SpiceDB needs its own cluster. Cache misses are the likely mechanism,
   and FUN-92 should record SpiceDB's cache hit rates to confirm it. Whether
   `full` consistency still costs too much once SpiceDB has its own cluster
   was not measured. So the ZedToken switch of ADR 0001 §8 may matter for the
   target, and FUN-92 should measure it. The switch keeps ADR 0001's
   prerequisite: the platform must apply freshness for its own membership
   writes first.

4. **Token lookup, license and tenant per call** are cheap in PostgreSQL
   (0.02–0.04 ms each), but each costs a round trip and work in Node. Two
   changes would cut the proxy's statements from 10 to about 4:
   - read token, user and license in one query;
   - keep the tenant in memory (one row in `single` mode).

   JWKS is cached by the verifier and does not show up at all.

5. **The gateway itself** needs 1.5–2.3 ms of CPU per call in this stand-in.
   The real gateway does more: JSON-RPC parsing, schema validation and the
   pseudonym lookup of ADR 0003. So 500 calls/s per instance means an
   instance of two or more cores, for example two Node processes.
6. **Functional gap found on the way.** `PATCH /authz/relationships` refuses
   wildcard subjects (`user:*`), which ADR 0001 §2 writes for `approved`,
   `blocked` and `observed`. Until the platform accepts them, the gateway
   cannot write its schema's relationships as designed.
7. **Stale reads with `minimizeLatency`.** It denied the first calls for up
   to SpiceDB's quantization window (5 s) after the grant: exactly the stale
   read that ADR 0001 §8 avoids with `full`. Otherwise it was no faster here,
   because nothing wrote during the `authz` scenarios.

## Recommendation

Proceed with the architecture. Nothing measured points at the platform
proxy, the platform JWT or the uncached per-call check as such. The proxy's
CPU is spread over ordinary request handling and database access, and both
scale out with replicas.

Before the call path counts as on target, these changes are needed:

| #   | Change                                                                                                                                                                             | Where                                                                                    | Needed for                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------- |
| 1   | Batch event intake (`POST /events` with many events), and a dispatcher that delivers batches concurrently; validated in FUN-92                                                     | platform API (global ADR amending G-0012 §5.3), `@funduslabs/events-server`, then FUN-78 | the target including event delivery    |
| 2   | SpiceDB on its own PostgreSQL cluster in the deploy bundle and in FUN-92                                                                                                           | `deploy/`, FUN-92                                                                        | stable check cost under writes         |
| 3   | Fewer statements per proxied call: one query for token, user and license, and the tenant kept in memory for a short time                                                           | `service-platform`                                                                       | platform CPU per call                  |
| 4   | Sizing guidance, confirmed by FUN-92: about 5 ms of platform CPU per checked call, with platform replicas scaling with the call rate                                               | `deploy/`, README                                                                        | 500 calls/s per gateway instance       |
| 5   | Wildcard subjects in `PATCH /authz/relationships` for relations that the fragment declares with wildcards                                                                          | `service-platform`                                                                       | ADR 0001 as written (FUN-73 and later) |
| 6   | Measure `full` against ZedTokens (`atLeastAsFresh`) with SpiceDB on its own cluster; switch as ADR 0001 §8 plans once the platform applies freshness for its own membership writes | FUN-92, fundusstack, then the gateway                                                    | knowing whether `full` fits the target |
| 7   | FUN-92 on a dedicated runner, recording per scenario the items listed below                                                                                                        | FUN-92 (may start from this harness)                                                     | the gate                               |

For change 7, FUN-92 should record per scenario:

- CPU and SQL statements per call;
- successful and aborted calls;
- SpiceDB cache hits;
- event delivery lag and backlog over time;
- the pseudonym lookup and the event `audience` included.

ADR [0004](../../docs/decisions/0004-call-path-capacity-and-event-delivery.md)
records the gateway's side of these decisions.
