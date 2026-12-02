/**
 * @file The trend of the benchmark (README.md): reads the `results.json`
 * of this run and of earlier runs (the artifacts CI downloaded into the
 * directory given as the first argument, one folder per run) and prints a
 * Markdown table of the added latency and the event delivery, newest first.
 * Usage: `node benchmark/trend.ts <earlier-runs> <this-run>/results.json`.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ScenarioResult } from "./measure.ts";
import { outcomeOf, type Verdict } from "./report.ts";

interface Results {
  readonly at: string;
  readonly environment: {
    readonly commit?: string;
    readonly runner?: string;
    readonly settings?: { readonly rate?: number };
    readonly aborted?: string;
  };
  readonly verdicts: readonly Verdict[];
  readonly results: readonly ScenarioResult[];
}

const [earlierDir = "", current = ""] = process.argv.slice(2);
const files = [
  current,
  ...(existsSync(earlierDir)
    ? readdirSync(earlierDir).map((run) => join(earlierDir, run, "results.json"))
    : []),
].filter((file) => existsSync(file));
const runs = files
  .map((file) => JSON.parse(readFileSync(file, "utf8")) as Results)
  .toSorted((a, b) => b.at.localeCompare(a.at))
  .slice(0, 10);

/** `p95 / p99` added in a scenario, and whether its checks passed. */
function addedOf(run: Results, scenario: string): string {
  const verdict = run.verdicts.find((entry) => entry.scenario === scenario);
  if (verdict === undefined) return "–";
  return `${verdict.addedMs.p95} / ${verdict.addedMs.p99}${verdict.failures.length === 0 ? "" : " ✗"}`;
}

/** Per `tools/call`: SQL statements of the gateway and of the platform, and the CPU milliseconds of both. */
function costOf(run: Results): string {
  const result = run.results.find((entry) => entry.name === "tools/call");
  if (result === undefined) return "–";
  const { mcp_gateway_app: gateway = 0, platform_app: platform = 0 } = result.statementsPerCall;
  const { "mcp-gateway": gatewayCpu = 0, platform: platformCpu = 0 } = result.cpuMsPerCall;
  return `${gateway} / ${platform} · ${gatewayCpu} / ${platformCpu}`;
}

/** Seconds until every event of a scenario arrived, or how many were missing. */
function deliveryOf(run: Results, scenario: string): string {
  const delivery = run.results.find((entry) => entry.name === scenario)?.delivery;
  if (delivery === undefined) return "–";
  return delivery.completeAfterSeconds === null
    ? `${delivery.missing} of ${delivery.audited} missing`
    : `${delivery.completeAfterSeconds} s`;
}

console.log(
  [
    "### Trend",
    "",
    "Added latency p95 / p99 in ms (✗: a check failed), when the last event of the window arrived, and per " +
      "`tools/call` the SQL statements of gateway / platform · their CPU ms (a regression signal on any runner).",
    "",
    "| When | Commit | Runner | Rate | Outcome | tools/list | tools/call | tools/call x2 | Delivery | Delivery x2 | Cost per tools/call |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...runs.map(
      (run) =>
        `| ${run.at.slice(0, 16).replace("T", " ")} | ${(run.environment.commit ?? "local").slice(0, 7)} | ` +
        `${run.environment.runner ?? "–"} | ${run.environment.settings?.rate ?? "–"} | ` +
        `${outcomeOf(run.verdicts, { rate: run.environment.settings?.rate ?? 0, ...(run.environment.aborted === undefined ? {} : { aborted: run.environment.aborted }) })} | ` +
        `${addedOf(run, "tools/list")} | ` +
        `${addedOf(run, "tools/call")} | ${addedOf(run, "tools/call x2")} | ${deliveryOf(run, "tools/call")} | ` +
        `${deliveryOf(run, "tools/call x2")} | ${costOf(run)} |`,
    ),
    "",
  ].join("\n"),
);
