import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";

/**
 * Prints the tables of REPORT.md from one or more `results.json`: latency
 * and added latency, CPU milliseconds per call of each component, SQL
 * statements per call, the stand-in's steps and event delivery. Every
 * row names its run (the folder of its file); the `direct` baseline comes
 * from the same run. Runs recorded before the harness counted calls itself
 * (`calls`, `cpuMsPerCall`) fall back to oha's rate.
 *
 *     node src/summarize.ts results/<time>/results.json [more …]
 */

interface Entry {
  run: string;
  scenario: string;
  rate: number;
  rps: number;
  requests: number;
  calls?: number;
  aborted?: number;
  cpuMsPerCall?: Record<string, number>;
  successRate: number;
  loadBefore: number[];
  latencyMs: Record<string, number>;
  usage: {
    windowSeconds?: number;
    cpuPercent: Record<string, number>;
    containers: Record<string, { meanCpuPercent: number; maxMemMb: number }>;
    maxRssMb: Record<string, number>;
  };
  sqlPerRequest: Record<string, number>;
  gatewaySteps?: Record<string, { p50: number; p95: number; p99: number }>;
  delivery?: {
    eventsWritten?: number;
    duplicates?: number;
    delivered: number;
    lagMs: Record<string, number | null>;
    drainAfterLoadMs: number;
    drained: boolean;
    purged?: Record<string, number>;
  };
}

const entries: Entry[] = process.argv.slice(2).flatMap((path) =>
  (JSON.parse(readFileSync(path, "utf8")) as { results: Omit<Entry, "run">[] }).results.map((entry) => ({
    ...entry,
    run: basename(dirname(path)),
  })),
);

function row(cells: readonly (string | number | null | undefined)[]): string {
  return `| ${cells.map((cell) => (cell === null || cell === undefined ? "–" : String(cell))).join(" | ")} |`;
}

function table(
  header: readonly string[],
  rows: readonly (readonly (string | number | null | undefined)[])[],
): void {
  console.log(row(header));
  console.log(row(header.map(() => "---")));
  for (const cells of rows) console.log(row(cells));
  console.log();
}

const round = (value: number, digits = 1): number => Math.round(value * 10 ** digits) / 10 ** digits;

function directOf(entry: Entry): Entry | undefined {
  return entries.find(
    (other) => other.run === entry.run && other.scenario === "direct" && other.rate === entry.rate,
  );
}

console.log("### Latency (ms) and added latency over `direct`\n");
table(
  ["run", "rate", "scenario", "achieved/s", "aborted", "load", "p50", "p95", "p99", "+p50", "+p95", "+p99"],
  entries.map((entry) => {
    const direct = directOf(entry);
    const added = (key: string): number | null =>
      direct === undefined ? null : round(entry.latencyMs[key]! - direct.latencyMs[key]!);
    return [
      entry.run,
      entry.rate,
      entry.scenario,
      entry.rps,
      entry.aborted,
      entry.loadBefore[0],
      round(entry.latencyMs.p50!),
      round(entry.latencyMs.p95!),
      round(entry.latencyMs.p99!),
      added("p50"),
      added("p95"),
      added("p99"),
    ];
  }),
);

console.log(
  "### CPU milliseconds per call (CPU time over the window ÷ calls the servers finished; containers from `docker stats`)\n",
);
table(
  [
    "run",
    "rate",
    "scenario",
    "platform",
    "gateway",
    "postgres",
    "spicedb postgres",
    "spicedb",
    "valkey",
    "platform RSS MB",
  ],
  entries.map((entry) => {
    const perCall = (percent: number | undefined): number | null => {
      if (percent === undefined) return null;
      if (entry.calls !== undefined && entry.usage.windowSeconds !== undefined)
        return entry.calls === 0 ? null : round((percent * 10 * entry.usage.windowSeconds) / entry.calls, 2);
      return entry.rps === 0 ? null : round((percent * 10) / entry.rps, 2);
    };
    const process = (name: string): number | null =>
      entry.cpuMsPerCall?.[name] ?? perCall(entry.usage.cpuPercent[name]);
    return [
      entry.run,
      entry.rate,
      entry.scenario,
      process("platform"),
      process("gateway"),
      perCall(entry.usage.containers.postgres?.meanCpuPercent),
      perCall(entry.usage.containers["spicedb-postgres"]?.meanCpuPercent),
      perCall(entry.usage.containers.spicedb?.meanCpuPercent),
      perCall(entry.usage.containers.valkey?.meanCpuPercent),
      entry.usage.maxRssMb.platform,
    ];
  }),
);

console.log("### SQL statements per call\n");
table(
  ["run", "rate", "scenario", "platform", "gateway", "spicedb"],
  entries.map((entry) => [
    entry.run,
    entry.rate,
    entry.scenario,
    entry.sqlPerRequest.platform,
    entry.sqlPerRequest.gateway,
    entry.sqlPerRequest.spicedb,
  ]),
);

console.log("### Steps in the gateway stand-in (ms, p50 / p95 / p99)\n");
const steps = ["jwtVerify", "authzEvaluate", "auditAttempt", "upstream", "auditCommit", "gatewayTotal"];
table(
  ["run", "rate", "scenario", ...steps],
  entries
    .filter((entry) => entry.gatewaySteps !== undefined && Object.keys(entry.gatewaySteps).length > 0)
    .map((entry) => [
      entry.run,
      entry.rate,
      entry.scenario,
      ...steps.map((step) => {
        const found = Object.entries(entry.gatewaySteps!).find(([key]) => key.endsWith(`.${step}`))?.[1];
        return found === undefined ? null : `${round(found.p50)} / ${round(found.p95)} / ${round(found.p99)}`;
      }),
    ]),
);

console.log("### Event delivery (gateway outbox → POST /events → platform outbox → webhook)\n");
table(
  [
    "run",
    "rate",
    "scenario",
    "events written",
    "delivered",
    "duplicates",
    "lag p50 ms",
    "lag p95 ms",
    "drained",
    "left after drain wait",
  ],
  entries
    .filter((entry) => entry.delivery !== undefined)
    .map((entry) => [
      entry.run,
      entry.rate,
      entry.scenario,
      entry.delivery!.eventsWritten ?? `${entry.requests} (HTTP answers)`,
      entry.delivery!.delivered,
      entry.delivery!.duplicates,
      entry.delivery!.lagMs.p50,
      entry.delivery!.lagMs.p95,
      entry.delivery!.drained ? `yes, ${round(entry.delivery!.drainAfterLoadMs / 1000, 0)} s` : "no",
      entry.delivery!.purged === undefined ? "" : JSON.stringify(entry.delivery!.purged),
    ]),
);
