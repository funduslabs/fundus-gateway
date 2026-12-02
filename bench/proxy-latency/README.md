# Proxy latency benchmark (spike FUN-47)

A throwaway harness, not product code: it measures what the platform proxy
plus the gateway's per-call work adds to an MCP `tools/call`, against the
1.0 target of **< 20 ms p95 and < 50 ms p99 added latency at 500 calls/s
per instance**. The findings are in [REPORT.md](./REPORT.md). The CI
benchmark (FUN-92) is the real gate; it may reuse this setup.

It is not a workspace package (`pnpm-workspace.yaml` lists `apps/*` and
`packages/*` only) and is left out of `knip`; it has its own
`package.json` and lockfile and uses the published `@funduslabs/*` packages.

## What runs

| Component        | What it is                                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| service-platform | Built from `fundusstack` (`BENCH_PLATFORM_DIR`), `tenancy.mode: single`, response validation off, one Node process                                        |
| gateway stand-in | `src/gateway.ts`: verifies the platform JWT, evaluates the `tools/call` batch of ADR 0001 §3, writes the audit row and the outbox row, forwards           |
| upstream         | `src/upstream.ts`: a stub MCP server that answers every `POST` at once                                                                                    |
| receiver         | `src/receiver.ts`: the tenant's webhook receiver; records how long after `occurredAt` each event arrived                                                  |
| containers       | `compose.yaml`: PostgreSQL 18 (platform, gateway and SpiceDB databases, `pg_stat_statements`), SpiceDB 1.57 on PostgreSQL, Valkey, Mailpit (sign-in mail) |
| load             | [oha](https://github.com/hatoo/oha) at a fixed rate with latency correction (no coordinated omission), 64 connections                                     |

`src/bootstrap.ts` sets the installation up through the platform API only:
the operator signs in (email code from Mailpit, authenticator app), creates
the tenant; the owner accepts the invitation, creates a personal access
token, acquires the gateway's license and subscribes the receiver to all
events; the gateway writes the relationships of one gateway, server and
tool with its product credential.

## Scenarios

Every call is `POST /api/mcp-gateway/mcp/vs_bench` on the platform with the
owner's personal access token; `x-bench-variant` tells the stand-in what to
do. Added latency is the scenario's percentile minus the `direct`
percentile at the same rate.

| Scenario         | Per call                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `direct`         | client → upstream, the baseline                                                                                                       |
| `proxy`          | platform proxy (tenant, token, license, `mcp_gateway.use`, JWT) → stand-in forwards; nothing else                                     |
| `authz`          | + JWT verified with `createPlatformJwtVerifier`, `POST /authz/evaluations` with `gateway#admitted`, `tool#admit`, `tool#call`, `full` |
| `authz-minimize` | the same with `minimizeLatency` instead of `full` (ADR 0001 §8)                                                                       |
| `audit`          | `authz` + one audit row in a tenant transaction (row-level security), no outbox row                                                   |
| `outbox`         | `authz` + the audit row and one outbox row (`@funduslabs/events-server`) in one transaction; the event is delivered                   |
| `adr`            | the order of ADR 0002 §8: `authz`, audit attempt row, forward, final state and outbox row in one transaction; delivered               |

Delivered means: the stand-in's outbox dispatcher posts the event to the
platform (`POST /events`, product credential), the platform's outbox
schedules a tenant webhook delivery, its worker posts it to the receiver.
The run records delivery lag and how long the queues took to drain; queues
still full after `BENCH_DRAIN_MS` are emptied so the next scenario starts
clean, and the result says how much was left.

Per scenario the run also records CPU (CPU seconds over the window, so 100 %
is one core) and peak memory of each process, `docker stats` of each
container, SQL statements per call per database (`pg_stat_statements`) and
the stand-in's time per step.

## Running

Needs Docker, oha (`brew install oha`), Node.js 22.18+ and a build of
service-platform.

```bash
# service-platform, built from a fundusstack checkout
(cd ../fundusstack && pnpm install && pnpm turbo run build --filter=@funduslabs/service-platform...)

cd bench/proxy-latency
export NODE_AUTH_TOKEN=…            # read access to the @funduslabs packages (GitHub Packages)
pnpm install --ignore-workspace
pnpm containers:up                   # containers
BENCH_PLATFORM_DIR=../../../fundusstack/apps/service-platform BENCH_RATES=100,250,500 pnpm bench
pnpm containers:down
```

| Variable             | Default    | Meaning                                                                                   |
| -------------------- | ---------- | ----------------------------------------------------------------------------------------- |
| `BENCH_PLATFORM_DIR` |            | `apps/service-platform` of a fundusstack checkout, built                                  |
| `BENCH_RATES`        | `500`      | calls per second, comma-separated; every scenario runs at every rate                      |
| `BENCH_DURATION`     | `60s`      | measured window per scenario and rate                                                     |
| `BENCH_WARMUP`       | `10s`      | load before each window, not measured                                                     |
| `BENCH_CONNECTIONS`  | `64`       | oha connections                                                                           |
| `BENCH_SCENARIOS`    | all        | comma-separated subset                                                                    |
| `BENCH_DRAIN_MS`     | `180000`   | how long to wait for event delivery after a window                                        |
| `BENCH_PROFILE`      |            | `1`: the platform runs with `--cpu-prof` (profile in the results)                         |
| `BENCH_OUTBOX_BATCH` | `20`       | the stand-in's dispatcher batch size                                                      |
| `BENCH_SPICEDB_HOST` | `postgres` | `spicedb-postgres`: SpiceDB on a PostgreSQL cluster of its own (also for `containers:up`) |

Results go to `results/<time>/results.json` (logs, the generated
`fundus.config.yaml` and profiles next to it, not committed). The ports are
fixed (`src/settings.ts`, `compose.yaml`): 47300–47303, 47025, 47379, 47432, 47433, 47443 and 47825 on
127.0.0.1.
