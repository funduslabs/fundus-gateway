# Benchmarks of the service

## Call path

[`call-path/`](./call-path) checks the performance target of 1.0
against the Compose bundle of [`deploy/`](../../../deploy/README.md):
under 20 ms p95 and 50 ms p99 added latency at 500 calls/s per gateway
instance, with the audit record of every call. A call is no event, so
nothing is delivered per call. It does the first run of the installation
through the APIs (`setUpInstallation.ts`), grants the stub's tool to the owner and gets an OAuth access token
as an MCP client does, then runs with [oha](https://github.com/hatoo/oha) at a fixed rate
(latency corrected):

| Scenario            | Instances | Rate | What                                                                                                    |
| ------------------- | --------- | ---- | ------------------------------------------------------------------------------------------------------- |
| `direct`            | –         | 500  | `tools/call` straight to the stub: the baseline                                                         |
| `direct tools/list` | –         | 500  | `tools/list` straight to the stub: the baseline of `tools/list`                                         |
| `tools/list`        | 1         | 500  | through the proxy, the platform's gateway, the MCP gateway and the way out of the platform's gateway    |
| `tools/call`        | 1         | 500  | the same; every call's audit record                                                                     |
| `direct x2`         | –         | 1000 | the baseline at twice the rate                                                                          |
| `tools/call x2`     | 2         | 1000 | the horizontal check: the gateway scaled to two instances, the platform's gateway restarted to use both |

Added latency is a scenario's percentile minus the `direct` percentile of
the same method and rate.
Each scenario records CPU per call by service, SQL statements per call by
database role (`pg_stat_statements` on both clusters), SpiceDB's cache
counters and the queues of events (the gateway's outbox, the platform's
outbox and its webhook deliveries) every second.
A scenario fails when its added p95 or p99 is not below the thresholds, on
an answer other than `200`, when fewer answers than the rate arrive, when
its baseline is not valid, when an instance of the horizontal check
answered too few of the calls, when the queues grew during the window,
or when a call has no succeeded audit record. `report.ts` holds every check.

```bash
pnpm --filter @fundusstack/service-mcp-gateway bench:call-path --build   # oha, Docker, `docker login ghcr.io` and `pnpm install` needed; BENCH_RATE=100 for a smaller machine
```

`call-path/run.sh` writes the bundle's configuration with plain HTTP to
the stub, and with request limits that one load generator
with one token does not hit: per client address
(`platform.rateLimits.requestsPerClient`, 600 a minute by default) and
the proxy's limits of the gateway per tenant and per credential
(`rateLimits.perTenant`, `perCredential` under `platform.products`, 6,000
and 600 a minute). Real traffic comes from many clients; the counters
still run on every request. It starts the bundle from empty volumes as the Compose
project `fundus-mcp-gateway-benchmark` with one gateway instance and
`call-path/compose.yaml`, which adds a fast stub MCP server, SpiceDB
on a PostgreSQL cluster of its own, `pg_stat_statements`,
and ports on 127.0.0.1 (47301, 47432, 47433, 47443, 47490). The gateway image gets the tag
`fundus-mcp-gateway:benchmark`. It needs the
bundle's ports free. Results go to
`call-path/results/<time>/` (`results.json`, `summary.md`).

| Variable                  | Default | Meaning                                                         |
| ------------------------- | ------- | --------------------------------------------------------------- |
| `BENCH_RATE`              | `500`   | calls/s against one instance; twice that against two            |
| `BENCH_DURATION`          | `30`    | seconds measured per scenario                                   |
| `BENCH_WARMUP`            | `10`    | seconds of the same load before each window, not measured       |
| `BENCH_CONNECTIONS`       | `64`    | connections of the load generator                               |
| `BENCH_DRAIN_BOUND`       | `60`    | seconds the queues of events may take to drain after a scenario |
| `BENCH_MAX_P95_MS`        | `20`    | added p95 threshold                                             |
| `BENCH_MAX_P99_MS`        | `50`    | added p99 threshold                                             |
| `BENCH_PLATFORM_REPLICAS` | `2`     | platform replicas                                               |
| `BENCH_RESULTS_DIR`       |         | where results go                                                |

CI runs it in the workflow `Benchmark` on main, every weekday night (skipped
when a scheduled run already finished every scenario for the commit) and on demand (`gh workflow run benchmark.yml`,
inputs `rate` and `duration`), never on pull requests. The job summary
shows the results and the trend of the last ten runs; `results.json` and
`summary.md` are kept as the artifact `benchmark-results` for 90 days. It runs
on the self-hosted runner `fundus-hetzner`, whose CPUs other jobs share, so it
cannot reach the target there.

## Overview queries

[`overview-queries/`](./overview-queries) measures the aggregates of the
console's overview over a large audit log: [`REPORT.md`](./overview-queries/REPORT.md)
holds the setup, the results and how to repeat them
(`pnpm --filter @fundusstack/service-mcp-gateway bench:overview`).
