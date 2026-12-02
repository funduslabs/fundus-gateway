import { readFileSync } from "node:fs";

/**
 * Prints the tables of REPORT.md from one or more `results.json`: latency
 * and added latency, CPU milliseconds per call of each component, SQL
 * statements per call, the stand-in's steps and event delivery.
 *
 *     node src/summarize.ts results/<time>/results.json [more …]
 */

interface Entry {
  scenario: string;
  rate: number;
  rps: number;
  requests: number;
  successRate: number;
  loadBefore: number[];
  latencyMs: Record<string, number>;
  usage: {
    cpuPercent: Record<string, number>;
    containers: Record<string, { meanCpuPercent: number; maxMemMb: number }>;
    maxRssMb: Record<string, number>;
  };
  sqlPerRequest: Record<string, number>;
  gatewaySteps?: Record<string, { p50: number; p95: number; p99: number }>;
  delivery?: {
    delivered: number;
    lagMs: Record<string, number | null>;
    drainAfterLoadMs: number;
    drained: boolean;
    purged?: Record<string, number>;
  };
}

const entries: Entry[] = process.argv
  .slice(2)
  .flatMap((path) => (JSON.parse(readFileSync(path, "utf8")) as { results: Entry[] }).results);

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
  return entries.find((other) => other.scenario === "direct" && other.rate === entry.rate);
}

console.log("### Latency (ms) and added latency over `direct`\n");
table(
  ["rate", "scenario", "achieved/s", "load", "p50", "p95", "p99", "+p50", "+p95", "+p99"],
  entries.map((entry) => {
    const direct = directOf(entry);
    const added = (key: string): number | null =>
      direct === undefined ? null : round(entry.latencyMs[key]! - direct.latencyMs[key]!);
    return [
      entry.rate,
      entry.scenario,
      entry.rps,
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
  "### CPU milliseconds per call (CPU time over the window ÷ calls; containers from `docker stats`)\n",
);
table(
  ["rate", "scenario", "platform", "gateway", "postgres", "spicedb", "valkey", "platform RSS MB"],
  entries.map((entry) => {
    const perCall = (percent: number | undefined): number | null =>
      percent === undefined || entry.rps === 0 ? null : round((percent * 10) / entry.rps, 2);
    return [
      entry.rate,
      entry.scenario,
      perCall(entry.usage.cpuPercent.platform),
      perCall(entry.usage.cpuPercent.gateway),
      perCall(entry.usage.containers.postgres?.meanCpuPercent),
      perCall(entry.usage.containers.spicedb?.meanCpuPercent),
      perCall(entry.usage.containers.valkey?.meanCpuPercent),
      entry.usage.maxRssMb.platform,
    ];
  }),
);

console.log("### SQL statements per call\n");
table(
  ["rate", "scenario", "platform", "gateway", "spicedb"],
  entries.map((entry) => [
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
  ["rate", "scenario", ...steps],
  entries
    .filter((entry) => entry.gatewaySteps !== undefined && Object.keys(entry.gatewaySteps).length > 0)
    .map((entry) => [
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
  ["rate", "scenario", "calls", "delivered", "lag p50 ms", "lag p95 ms", "drained", "left after drain wait"],
  entries
    .filter((entry) => entry.delivery !== undefined)
    .map((entry) => [
      entry.rate,
      entry.scenario,
      entry.requests,
      entry.delivery!.delivered,
      entry.delivery!.lagMs.p50,
      entry.delivery!.lagMs.p95,
      entry.delivery!.drained ? `yes, ${round(entry.delivery!.drainAfterLoadMs / 1000, 0)} s` : "no",
      entry.delivery!.purged === undefined ? "" : JSON.stringify(entry.delivery!.purged),
    ]),
);
