# Proxy latency benchmark (spike FUN-47)

The spike that measured the platform proxy plus the gateway's per-call work
against the 1.0 target of **< 20 ms p95 and < 50 ms p99 added latency at
500 calls/s per instance**, with a stand-in for the gateway. Its findings
are in [REPORT.md](./REPORT.md) and its raw results in [results/](./results);
both stay as the evidence of
ADR 0004.

The harness itself was replaced by the benchmark of the real gateway
against the bundle, [`deploy/e2e/benchmark`](../../deploy/e2e/benchmark)
(FUN-92, ADR 0024),
and removed; it is in the history of this directory up to commit `0301a01`.
