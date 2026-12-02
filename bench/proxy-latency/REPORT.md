# Report: platform proxy plus a SpiceDB check per call (spike FUN-47)

**Question.** Can an MCP `tools/call` pass the platform proxy (token,
license, `mcp_gateway.use`, JWT), an uncached SpiceDB check in the gateway,
an audit write and one event, and stay under **20 ms p95 and 50 ms p99
added latency at 500 calls/s per gateway instance**?

**Short answer.** Not as built today, and this machine cannot show the
latency either way. What it does show, independent of the noise, is the
cost per call, where it goes and three bottlenecks that must change before
the target is reachable: event delivery is an order of magnitude too slow,
SpiceDB loses its caches when it shares PostgreSQL with writers, and the
platform spends 4–5 ms of CPU per checked call, so it needs several
replicas per gateway instance. **Recommendation: proceed with the
architecture** (proxy, platform JWT, uncached check per call, outbox) and
make the changes in [Recommendation](#recommendation); ADR
[0004](../../docs/decisions/0004-call-path-capacity-and-event-delivery.md)
records them. FUN-92 (benchmark in CI, on a dedicated runner) is the gate.

## Setup

Harness and how to run it: [README.md](./README.md). In short:
service-platform from fundusstack `main` at `0eba998` (one Node process,
`tenancy.mode: single`, response validation off), a stand-in for the
gateway's call path built on the published `@funduslabs/server`
(`createPlatformJwtVerifier`), `@funduslabs/platform-sdk`
(`authz.evaluate`, product credentials) and `@funduslabs/events-server`
0.2.0 (outbox and dispatcher), a stub upstream, a webhook receiver, and
PostgreSQL 18, SpiceDB 1.57 (PostgreSQL datastore), Valkey and Mailpit in
Docker. Load from oha at a fixed rate with latency correction, 64
connections, 10 s warm-up and 60 s measured per scenario (30 s in runs
2–4). Every call is `POST /api/mcp-gateway/mcp/vs_bench` with a personal
access token. The checked calls evaluate the batch of ADR 0001 §3
(`gateway#admitted`, `tool#admit`, `tool#call`) with `full` consistency
unless noted. The schema is the fragment of ADR 0001 §2, except that
`approved` takes plain subjects instead of `user:*` (see finding 6).

| Run                                                                           | What                                                                                                                      |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [1-main](./results/1-main/results.json)                                       | all seven scenarios at 100, 250 and 500 calls/s                                                                           |
| [2-profile](./results/2-profile/results.json)                                 | `direct`, `proxy`, `authz` at 100/s with the platform under `--cpu-prof` ([profile.txt](./results/2-profile/profile.txt)) |
| [3-spicedb-own-postgres](./results/3-spicedb-own-postgres/results.json)       | `direct`, `authz`, `audit`, `outbox` at 100/s, SpiceDB on a PostgreSQL of its own                                         |
| [4-spicedb-shared-postgres](./results/4-spicedb-shared-postgres/results.json) | the same, right after, SpiceDB on the shared PostgreSQL                                                                   |

### Machine and load: read every latency below as indicative

|         |                                                                                                                                                                                                                                                                        |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Machine | Apple M1 Max, 10 cores, 32 GB, macOS (Darwin 25.6), Node.js 25.3                                                                                                                                                                                                       |
| Docker  | Docker Desktop 24.0.2, a VM with **5 CPUs and 8.7 GB** for every container on the machine                                                                                                                                                                              |
| Load    | about 10 other coding agents ran builds and Testcontainers suites at the same time: 1,400–1,450 processes, **load average 15–290 on 10 cores** during the runs (recorded per scenario in `loadBefore`/`loadAfter`), other agents' PostgreSQL containers in the same VM |

The processes of the benchmark did not get a core when they needed one.
That stretches the tails (p95/p99) by up to seconds, and the platform's
latency moved between runs with the same settings (`proxy` at 100/s: p95
611 ms in run 1, 1,006 ms in run 2). The latency numbers therefore cannot
be compared with the target; they show orders of magnitude and the
saturation points. **CPU time per call** (CPU seconds of each process over
the window ÷ calls) and **SQL statements per call** depend far less on the
contention and carry the conclusions. Container CPU comes from
`docker stats` in an overcommitted VM and is the least reliable figure.

## Results

### Latency and throughput (run 1)

Added = scenario percentile minus the `direct` percentile at the same
rate (`direct`: p50 0.2–0.3, p95 0.8–1.5, p99 2.8–4.5 ms).

| Scenario         | 100/s: +p50 / +p95 / +p99 ms             | 250/s: achieved, +p50 | 500/s: achieved, +p50 |
| ---------------- | ---------------------------------------- | --------------------- | --------------------- |
| `proxy`          | 28 / 611 / 1,072                         | 250/s, 35 ms          | **399/s**, 4.8 s      |
| `authz`          | 63 / 1,217 / 1,565                       | **219/s**, 1.5 s      | **241/s**, 13 s       |
| `authz-minimize` | 46 / 1,181 / 1,565                       | 203/s, 6.2 s          | 215/s, 17 s           |
| `audit`          | 13,760 / 16,676 / 16,837 (72/s achieved) | 184/s, 10 s           | 153/s, 24 s           |
| `outbox`         | 5,419 / 12,027 / 13,039 (79/s achieved)  | 161/s, 13 s           | 165/s, 20 s           |
| `adr`            | 572 / 1,292 / 1,510                      | 147/s, 14 s           | 83/s, 21 s            |

Once the offered rate exceeds what a scenario achieves, the queue grows
for the whole window and latency is seconds. No scenario with a check
reached 250 calls/s on this machine. In the quieter validation runs (3–4,
load 33–45), `authz` at 100/s added 41 / 206 / 340 ms (p50/p95/p99) and,
inside the stand-in, the evaluation took 15 ms at p50.

### Where the time goes inside the gateway stand-in (ms, p50 / p95)

| Step                                 | run 3, 100/s, SpiceDB own PostgreSQL | run 1, 250/s      |
| ------------------------------------ | ------------------------------------ | ----------------- |
| JWT verification (JWKS cached)       | 0.2–0.3 / 0.8–1.6                    | 0.3–0.8 / 1.2–3.3 |
| `POST /authz/evaluations` (3 checks) | 15–43 / 75–192                       | 102–165 / 200–251 |
| audit attempt row (`adr` only)       | –                                    | 12 / 29           |
| forward to the upstream              | 0.5–0.7 / 1.5–2.5                    | 0.5–1.0 / 1.4–4.1 |
| commit: audit row                    | 5.8 / 26                             | 8.1 / 21          |
| commit: audit row + outbox row       | 12.5 / 35                            | 16 / 41           |

The authorisation round trip dominates the gateway's share. JWT
verification and forwarding are negligible. The outbox row doubles the
commit time (one more `insert` of a JSON payload in the same transaction).
The order of ADR 0002 §8 (`adr`: attempt row before forwarding, final state
and outbox after) adds one transaction per call.

### CPU per call, in milliseconds (run 1, 250 and 500/s, where background work is spread over many calls)

| Scenario | platform | gateway stand-in | PostgreSQL (all databases) | SpiceDB |
| -------- | -------- | ---------------- | -------------------------- | ------- |
| `proxy`  | 2.6–3.2  | 0.4–0.5          | 1.9–2.4                    | 1.1–1.5 |
| `authz`  | 4.0–4.3  | 1.0              | 3.1–3.2                    | 2.9–3.0 |
| `audit`  | 4.1–4.3  | 1.2–1.3          | 6.3–7.4                    | 5.3–6.9 |
| `outbox` | 4.3      | 1.4              | 8.0–8.6                    | 5.9–6.2 |
| `adr`    | 4.3–5.0  | 1.7–1.9          | 9.8–13.2                   | 7.1–9.2 |

At 500/s the platform process ran at 96–102 % of one core in `proxy` and
`authz`: it was the bottleneck there. With database writes, the platform
was at 41–71 % and SpiceDB and PostgreSQL were the bottleneck (see finding 3).

### SQL statements per call (`pg_stat_statements`, run 1)

| Scenario | platform  | gateway | SpiceDB |
| -------- | --------- | ------- | ------- |
| `proxy`  | 10.1      | 0       | 0.7–1.0 |
| `authz`  | 15.2      | 0       | 1.5–2.4 |
| `audit`  | 15.2      | 4.2     | 16–19   |
| `outbox` | 16.0      | 5.3     | 19–20   |
| `adr`    | 16.1–17.4 | 9.3–9.7 | 25–35   |

The proxy's 10 statements are four `select`s (tenant, token, user,
license) and two transactions (`begin`, `set_config`, `commit`), each
0.02–0.04 ms inside PostgreSQL. The evaluation adds five (tenant and user
again, one more transaction). The cost of these statements is the round
trips and the work in Node, not PostgreSQL.

### Event delivery

Each `outbox`/`adr` call writes one event. The stand-in's dispatcher
(`@funduslabs/events-server`, one replica, batch 20) posts it to
`POST /events`, the platform's outbox schedules the webhook delivery and
its worker posts it to the receiver.

| Run, rate                        | events written | delivered by the end of the drain wait | lag p50 / p95 | left in the gateway outbox |
| -------------------------------- | -------------- | -------------------------------------- | ------------- | -------------------------- |
| 1, `outbox` 100/s (60 s + 180 s) | 4,675          | 4,176                                  | 147 s / 188 s | 520                        |
| 1, `outbox` 500/s (60 s + 180 s) | 9,815          | 5,378                                  | 114 s / 198 s | 4,429                      |
| 3, `outbox` 100/s (30 s + 60 s)  | 2,977          | 2,235                                  | 42 s / 68 s   | 724                        |

Delivery ran at about **17–27 events/s** (delivered ÷ load and drain time), whatever the offered rate. The
platform's own outbox and webhook queues stayed small (≤ 28 left), so the
gateway's dispatcher is the bottleneck: it delivers one message at a time,
and each one is a lease confirmation, one HTTP request with a full
platform transaction behind it, and an update. No event was lost or
delivered twice (the receiver counts duplicates by event id).

## Bottlenecks and costs

1. **Event delivery (blocking).** One event per call cannot reach the
   platform at more than ~30/s through one sequential dispatcher, so the
   target "including event delivery" (README, FUN-92) fails at any rate
   above that, on any machine within an order of magnitude of this one.
   It needs batches (many events per `POST /events`) and concurrent
   delivery. That changes the platform API and `@funduslabs/events-server`.
2. **Platform CPU per call.** 2.6–3.2 ms for the proxy alone, 4–5 ms with
   the evaluation (the gateway's evaluation goes through the platform as
   well). One platform process therefore tops out at ~250 checked calls/s
   (measured: 241/s), and for low latency it should run well below that.
   **Sizing: about 4–5 ms of platform CPU per checked call, so at 500
   calls/s at least 3–4 platform cores per gateway instance**, which is
   horizontal scaling as designed (G-0011), but it has to be planned for.
   Profile of the platform's busy time (run 2):
   - database access (Drizzle query building and the postgres driver): 28 %;
   - outgoing HTTP (`fetch` of the forward and the SpiceDB HTTP API): 12 %,
     plus 5 % web streams;
   - garbage collection: 4 %;
   - JWT signing (jose, RS256): 1.4 %, negligible;
   - Valkey (rate limit counters): 2 %.
3. **SpiceDB sharing PostgreSQL with writers.** SpiceDB's revisions are
   PostgreSQL snapshots of the whole cluster. As soon as the gateway writes
   (audit rows, outbox), every `full`-consistency check sees a new revision
   and misses SpiceDB's caches: SpiceDB statements per call rise from
   ~1.5–2.4 to 19–23, and its CPU per call doubles. Measured back to back
   (runs 3 and 4, `audit` at 100/s): SpiceDB 4.2 ms CPU per call on its own
   PostgreSQL vs 7.5 ms on the shared one, PostgreSQL 4.2 vs 8.6 ms. SpiceDB
   needs its own datastore. `full` consistency only costs extra when
   something writes, and something always writes on the call path, so the
   ZedToken switch planned in ADR 0001 §8 matters for the target too.
4. **Token lookup, license and tenant per call** are cheap in PostgreSQL
   (0.02–0.04 ms each) but cost a round trip and Node work each. Reading
   token, user and license in one query and keeping the tenant (one row in
   `single` mode) cuts the proxy's statements from 10 to about 4. JWKS is
   cached by the verifier and does not show up at all.
5. **The gateway itself** needs 1–2 ms of CPU per call in this stand-in. The
   real gateway does more (JSON-RPC parsing, schema validation, the
   pseudonym HMAC of ADR 0003), so 500 calls/s per instance means an
   instance of two or more cores (two Node processes).
6. **Functional gap found on the way:** `PATCH /authz/relationships`
   refuses wildcard subjects (`user:*`), which ADR 0001 §2 writes for
   `approved`, `blocked` and `observed`. Without a fix in the platform, the
   gateway cannot write its schema's relationships as designed.
7. `minimizeLatency` denied the first calls for up to SpiceDB's
   quantization window (5 s) after the grant: exactly the stale read ADR
   0001 §8 avoids with `full`. Otherwise it was no faster here, since no
   writes ran in the `authz` scenarios.

## Recommendation

Proceed with the architecture: nothing measured points at the platform
proxy, the platform JWT or the uncached per-call check as such. The proxy's
CPU is spread over ordinary request handling and database access, and both
scale out with replicas. Before the call path counts as on target:

| #   | Change                                                                                                                     | Where                                                                                    | Needed for                              |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------- |
| 1   | Batch event intake (`POST /events` with many events) and a dispatcher that delivers batches concurrently                   | platform API (global ADR amending G-0012 §5.3), `@funduslabs/events-server`, then FUN-78 | the target including event delivery     |
| 2   | SpiceDB on its own PostgreSQL in the deploy bundle and in FUN-92                                                           | `deploy/`, FUN-92                                                                        | stable check latency under writes       |
| 3   | Fewer statements per proxied call: one query for token, user and license; tenant kept in memory for a short time           | `service-platform`                                                                       | platform CPU per call                   |
| 4   | Sizing guidance: ~5 ms platform CPU per checked call; platform replicas scale with the gateway's call rate                 | `deploy/`, README                                                                        | 500 calls/s per gateway instance        |
| 5   | Wildcard subjects in `PATCH /authz/relationships` for relations the fragment declares with wildcards                       | `service-platform`                                                                       | ADR 0001 as written (FUN-73 and later)  |
| 6   | Switch the call path to ZedTokens (`atLeastAsFresh`) as ADR 0001 §8 plans, measured again                                  | fundusstack, then the gateway                                                            | the target with writes on the call path |
| 7   | FUN-92 on a dedicated runner, recording CPU per call and statements per call next to latency, gating on event delivery lag | FUN-92 (may start from this harness)                                                     | the gate                                |

ADR [0004](../../docs/decisions/0004-call-path-capacity-and-event-delivery.md)
records the gateway's side of these decisions.
