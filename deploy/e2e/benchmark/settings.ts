import { readFileSync } from "node:fs";
import { join } from "node:path";

/** `deploy/`, where `docker compose` runs and `.env` lives. */
export const deployDir = join(import.meta.dirname, "..", "..");

/** The secrets of `deploy/.env` (`generate-env.sh`). */
const env = Object.fromEntries(
  readFileSync(join(deployDir, ".env"), "utf8")
    .split("\n")
    .filter((line) => line.includes("=") && !line.startsWith("#"))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
);

function secret(name: string): string {
  const value = env[name];
  if (value === undefined || value === "") throw new Error(`${name} is missing in deploy/.env.`);
  return value;
}

function number(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive number.`);
  return value;
}

/** How the benchmark runs (README.md, "Benchmark"); every value can be set in the environment. */
export const settings = {
  /** Calls per second against one gateway instance; the horizontal check offers twice as many to two. */
  rate: number("BENCH_RATE", 500),
  /** Seconds measured per scenario, after `warmup` seconds of the same load. */
  duration: number("BENCH_DURATION", 30),
  warmup: number("BENCH_WARMUP", 10),
  /** Connections of the load generator. */
  connections: number("BENCH_CONNECTIONS", 64),
  /** Seconds after a window within which every call's event must have reached the receiver. */
  deliveryBound: number("BENCH_DELIVERY_BOUND", 60),
  /** The target (README "Performance", ADR 0004): added latency in milliseconds. */
  thresholds: { p95: number("BENCH_MAX_P95_MS", 20), p99: number("BENCH_MAX_P99_MS", 50) },
  /** Where results go; `results/<time>` by default. */
  resultsDir:
    process.env["BENCH_RESULTS_DIR"] ??
    join(import.meta.dirname, "results", new Date().toISOString().replaceAll(":", "-")),
  stubUrl: "http://127.0.0.1:47301/mcp",
  receiverUrl: "http://127.0.0.1:47302",
  /** The receiver as the platform reaches it (`benchmark/compose.yaml`). */
  webhookUrl: "http://10.89.251.20:4001/hook",
  /** The bundle's cluster (platform and gateway) and SpiceDB's own, as superusers. */
  postgresUrl: `postgres://postgres:${secret("POSTGRES_PASSWORD")}@127.0.0.1:47432/fundus`,
  spiceDbPostgresUrl: `postgres://spicedb:${secret("SPICEDB_DATABASE_PASSWORD")}@127.0.0.1:47433/spicedb`,
  spiceDb: {
    url: "http://127.0.0.1:47443",
    metricsUrl: "http://127.0.0.1:47490/metrics",
    presharedKey: secret("SPICEDB_PRESHARED_KEY"),
  },
} as const;
