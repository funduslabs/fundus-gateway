import type { BacklogSample } from "./collectors.ts";
import type { ScenarioResult } from "./measure.ts";

/** A scenario through the gateway with its added latency and the checks it failed. */
export interface Verdict {
  readonly scenario: string;
  /** The scenario's percentile minus its baseline's, in milliseconds (rounded for display). */
  readonly addedMs: { readonly p50: number; readonly p95: number; readonly p99: number };
  readonly failures: readonly string[];
}

/** What the verdicts judge against (`settings`). */
export interface Criteria {
  readonly thresholds: { readonly p95: number; readonly p99: number };
  /** Seconds of the measured window and of the delivery bound after it. */
  readonly duration: number;
  readonly deliveryBound: number;
  /** Connections of the load generator: calls that may straddle a window's boundaries. */
  readonly connections: number;
}

const round = (value: number): number => Math.round(value * 10) / 10;

/** Messages and deliveries queued between the calls and the tenant's webhook. */
const queued = (sample: BacklogSample): number =>
  sample.gatewayOutbox + sample.platformOutbox + sample.webhookDeliveries;

/** Answers `200` per second of the window: aborted calls and errors do not count. */
function succeededRateOf(result: ScenarioResult, duration: number): number {
  return (result.load.statuses["200"] ?? 0) / duration;
}

/** Why a load does not hold as a measurement at its offered rate: other answers, errors, a rate not kept, no percentiles. */
function loadFailuresOf(result: ScenarioResult, duration: number): string[] {
  const failures: string[] = [];
  const notOk = Object.entries(result.load.statuses).filter(([status]) => status !== "200");
  if (notOk.length > 0) failures.push(`answers other than 200: ${JSON.stringify(Object.fromEntries(notOk))}`);
  if (Object.keys(result.load.errors).length > 0)
    failures.push(`connection errors: ${JSON.stringify(result.load.errors)}`);
  const rate = succeededRateOf(result, duration);
  if (rate < result.load.offered * 0.98)
    failures.push(`${round(rate)} answers/s of ${result.load.offered}/s`);
  const { p50, p95, p99 } = result.load.latencyMs;
  if (![p50, p95, p99].every(Number.isFinite)) failures.push("no latency percentiles");
  return failures;
}

/**
 * Judges every scenario through the gateway against the `direct` baseline
 * of the same method and rate, which must itself be a valid measurement:
 * added p95 and p99 below the target, every answer `200` and the rate kept;
 * for `tools/call` also every answered call recorded as succeeded (calls
 * the load generator gave up are `cancelled`), each audit record's event
 * once at the platform and at the tenant's webhook within the bound, and
 * queues that did not grow during the window (ADR 0004 §7).
 */
export function verdictsOf(results: readonly ScenarioResult[], criteria: Criteria): Verdict[] {
  return results
    .filter((result) => result.path === "gateway")
    .map((result) => {
      const failures = loadFailuresOf(result, criteria.duration);
      const direct = results.find(
        (other) =>
          other.path === "direct" &&
          other.method === result.method &&
          other.load.offered === result.load.offered,
      );
      const baselineFailures =
        direct === undefined ? ["no baseline"] : loadFailuresOf(direct, criteria.duration);
      if (baselineFailures.length > 0)
        failures.push(`invalid direct baseline: ${baselineFailures.join("; ")}`);
      const added = (key: "p50" | "p95" | "p99"): number =>
        direct === undefined ? Number.NaN : result.load.latencyMs[key] - direct.load.latencyMs[key];
      const addedMs = { p50: added("p50"), p95: added("p95"), p99: added("p99") };
      if (!(addedMs.p95 < criteria.thresholds.p95))
        failures.push(`added p95 ${round(addedMs.p95)} ms, not below ${criteria.thresholds.p95} ms`);
      if (!(addedMs.p99 < criteria.thresholds.p99))
        failures.push(`added p99 ${round(addedMs.p99)} ms, not below ${criteria.thresholds.p99} ms`);
      // Each instance of the horizontal check answered at least half its share of the calls.
      const served = Object.values(result.callsByInstance);
      const total = served.reduce((sum, count) => sum + count, 0);
      if (
        result.instances > 1 &&
        (served.length < result.instances || served.some((count) => count < total / (2 * result.instances)))
      )
        failures.push(`not every gateway instance took calls: ${JSON.stringify(result.callsByInstance)}`);
      const delivery = result.delivery;
      if (delivery !== undefined) {
        const succeeded = delivery.outcomes["allowed/succeeded"] ?? 0;
        const cancelled = delivery.outcomes["allowed/cancelled"] ?? 0;
        if (succeeded + cancelled !== delivery.audited || cancelled > result.load.aborted)
          failures.push(`calls not recorded as succeeded: ${JSON.stringify(delivery.outcomes)}`);
        // Up to one call per connection can straddle each end of the window (oha has no request ids).
        const answered = result.load.statuses["200"] ?? 0;
        if (Math.abs(succeeded - answered) > criteria.connections)
          failures.push(`${answered} calls answered, ${succeeded} recorded as succeeded`);
        if (delivery.atPlatform !== delivery.audited)
          failures.push(`${delivery.audited - delivery.atPlatform} events not at the platform`);
        if (delivery.duplicatesAtPlatform > 0)
          failures.push(`${delivery.duplicatesAtPlatform} events received twice by the platform`);
        if (delivery.missing > 0)
          failures.push(`${delivery.missing} of ${delivery.audited} events never delivered`);
        if (delivery.late > 0)
          failures.push(
            `${delivery.late} of ${delivery.audited} events delivered later than ${criteria.deliveryBound} s after the window`,
          );
        if (delivery.duplicates > 0) failures.push(`${delivery.duplicates} events delivered twice`);
        const inWindow = result.backlog.filter((sample) => sample.second <= criteria.duration);
        const first = inWindow[0];
        const last = inWindow.at(-1);
        if (
          first === undefined ||
          last === undefined ||
          inWindow.length < criteria.duration / 2 ||
          first.second > 2 ||
          last.second < criteria.duration - 2
        )
          failures.push(`${inWindow.length} backlog samples, not covering the window`);
        else if (queued(last) - queued(first) > Math.max(2 * succeededRateOf(result, criteria.duration), 50))
          failures.push(`the event backlog grew by ${queued(last) - queued(first)} during the window`);
      }
      return {
        scenario: result.name,
        addedMs: { p50: round(addedMs.p50), p95: round(addedMs.p95), p99: round(addedMs.p99) },
        failures,
      };
    });
}

const cell = (value: number | null | undefined): string =>
  value === null || value === undefined ? "–" : String(round(value));

/** The rate of the target: a run at another rate is a diagnosis. */
const TARGET_RATE = 500;

/** What a run says about the target: met or missed, or nothing (an incomplete run, another rate). */
export function outcomeOf(
  verdicts: readonly Verdict[],
  run: { readonly rate: number; readonly aborted?: string },
): string {
  if (run.aborted !== undefined) return "incomplete run";
  if (run.rate !== TARGET_RATE) return `diagnosis at ${run.rate} calls/s, not the target's ${TARGET_RATE}`;
  if (verdicts.length === 0) return "incomplete run";
  return verdicts.every((verdict) => verdict.failures.length === 0) ? "target met" : "target missed";
}

/** The results as Markdown: the job summary in CI and `summary.md` next to `results.json`. */
export function summaryOf(input: {
  readonly results: readonly ScenarioResult[];
  readonly verdicts: readonly Verdict[];
  readonly environment: Readonly<Record<string, unknown>>;
  readonly settings: Criteria & {
    readonly rate: number;
    readonly warmup: number;
  };
  /** Why the run ended before every scenario, if it did. */
  readonly aborted?: string;
}): string {
  const { results, verdicts, settings } = input;
  const lines = [
    `## Call path benchmark: ${outcomeOf(verdicts, { rate: settings.rate, ...(input.aborted === undefined ? {} : { aborted: input.aborted }) })}`,
    ...(input.aborted === undefined ? [] : ["", `The run ended early: ${input.aborted}`]),
    "",
    `Target: added latency < ${settings.thresholds.p95} ms p95 and < ${settings.thresholds.p99} ms p99 at ` +
      `${settings.rate} calls/s per gateway instance, every event delivered within ${settings.deliveryBound} s ` +
      `(ADR 0004, ADR 0024). Window ${settings.duration} s after ${settings.warmup} s warm-up, ` +
      `${settings.connections} connections.`,
    "",
    "| Scenario | Instances | Offered/s | Answered 200/s | p50 ms | p95 ms | p99 ms | Added p50 / p95 / p99 ms | Verdict |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...results.map((result) => {
      const verdict = verdicts.find(({ scenario }) => scenario === result.name);
      const { p50, p95, p99 } = result.load.latencyMs;
      return (
        `| ${result.name} | ${result.instances} | ${result.load.offered} | ${cell(succeededRateOf(result, settings.duration))} | ` +
        `${cell(p50)} | ${cell(p95)} | ${cell(p99)} | ` +
        `${verdict === undefined ? "baseline" : `${verdict.addedMs.p50} / ${verdict.addedMs.p95} / ${verdict.addedMs.p99}`} | ` +
        `${verdict === undefined ? "" : verdict.failures.length === 0 ? "pass" : "**fail**"} |`
      );
    }),
    "",
    "### Event delivery",
    "",
    "| Scenario | Audited | Outcomes | At the platform | Delivered | Lag p50 / p95 / p99 / max ms | Complete after s | Peak backlog (gateway / platform / webhooks) |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...results.flatMap((result) => {
      const delivery = result.delivery;
      if (delivery === undefined) return [];
      const peak = (key: "gatewayOutbox" | "platformOutbox" | "webhookDeliveries"): number =>
        Math.max(0, ...result.backlog.map((sample) => sample[key]));
      return [
        `| ${result.name} | ${delivery.audited} | ${Object.entries(delivery.outcomes)
          .map(([key, count]) => `${key}: ${count}`)
          .join(", ")} | ${delivery.atPlatform} | ${delivery.delivered} | ` +
          `${cell(delivery.lagMs.p50)} / ${cell(delivery.lagMs.p95)} / ${cell(delivery.lagMs.p99)} / ${cell(delivery.lagMs.max)} | ` +
          `${cell(delivery.completeAfterSeconds)} | ${peak("gatewayOutbox")} / ${peak("platformOutbox")} / ${peak("webhookDeliveries")} |`,
      ];
    }),
    "",
    "### Cost per call",
    "",
    "| Scenario | CPU ms by service | SQL statements by role |",
    "| --- | --- | --- |",
    ...results.map(
      (result) =>
        `| ${result.name} | ${Object.entries(result.cpuMsPerCall)
          .map(([service, ms]) => `${service} ${ms}`)
          .join(", ")} | ${Object.entries(result.statementsPerCall)
          .map(([role, count]) => `${role} ${count}`)
          .join(", ")} |`,
    ),
    "",
  ];
  const failed = verdicts.filter((verdict) => verdict.failures.length > 0);
  if (failed.length > 0) {
    lines.push("### Failed checks", "");
    for (const verdict of failed) lines.push(`- ${verdict.scenario}: ${verdict.failures.join("; ")}`);
    lines.push("");
  }
  lines.push(
    "<details><summary>Environment</summary>",
    "",
    "```json",
    JSON.stringify(input.environment, null, 2),
    "```",
    "",
    "</details>",
    "",
  );
  return lines.join("\n");
}
