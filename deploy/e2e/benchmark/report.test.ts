import { deepStrictEqual, match, ok } from "node:assert/strict";
import { describe, it } from "node:test";
import type { ScenarioResult } from "./measure.ts";
import { type Criteria, verdictsOf } from "./report.ts";

const criteria: Criteria = { thresholds: { p95: 20, p99: 50 }, duration: 30, deliveryBound: 60 };

/** A scenario that holds: 500/s for 30 s, all `200`, with `latencyMs` as given. */
function scenarioOf(
  overrides: Partial<ScenarioResult> & Pick<ScenarioResult, "name" | "path">,
): ScenarioResult {
  return {
    method: "tools/call",
    instances: 1,
    load: {
      offered: 500,
      achieved: 500,
      latencyMs: { p50: 1, p95: 2, p99: 3, max: 4 },
      statuses: { "200": 15_000 },
      aborted: 0,
      errors: {},
    },
    calls: 15_000,
    cpuMsPerCall: {},
    statementsPerCall: {},
    spiceDbCache: {},
    backlog: Array.from({ length: 31 }, (_, second) => ({
      second,
      gatewayOutbox: 10,
      platformOutbox: 0,
      webhookDeliveries: 0,
      delivered: 0,
    })),
    drainedAfterSeconds: 1,
    ...overrides,
  };
}

const delivered = {
  audited: 15_000,
  outcomes: { "allowed/succeeded": 15_000 },
  atPlatform: 15_000,
  duplicatesAtPlatform: 0,
  delivered: 15_000,
  missing: 0,
  duplicates: 0,
  lagMs: { p50: 10, p95: 20, p99: 30, max: 40 },
  completeAfterSeconds: 2,
};

const direct = scenarioOf({ name: "direct", path: "direct" });

/** The failures of one `tools/call` scenario through the gateway next to `baseline`. */
function failuresOf(call: Partial<ScenarioResult>, baseline: ScenarioResult = direct): readonly string[] {
  const [verdict] = verdictsOf(
    [baseline, scenarioOf({ name: "tools/call", path: "gateway", delivery: delivered, ...call })],
    criteria,
  );
  ok(verdict);
  return verdict.failures;
}

describe("verdictsOf", () => {
  it("passes a scenario within the target", () => {
    deepStrictEqual(failuresOf({}), []);
  });

  it("fails at the threshold itself, before rounding", () => {
    const at = failuresOf({
      load: { ...direct.load, latencyMs: { p50: 1, p95: 22, p99: 3.04 + 50, max: 60 } },
    });
    match(at.join("\n"), /added p95 20 ms, not below 20 ms/u);
    match(at.join("\n"), /added p99 50 ms, not below 50 ms/u);
  });

  it("refuses a baseline that is not a measurement", () => {
    const broken = scenarioOf({
      name: "direct",
      path: "direct",
      load: {
        ...direct.load,
        statuses: { "500": 15_000 },
        latencyMs: { p50: 1, p95: 900, p99: 900, max: 900 },
      },
    });
    match(failuresOf({}, broken).join("\n"), /invalid direct baseline: answers other than 200/u);
  });

  it("refuses a baseline of another method", () => {
    const [verdict] = verdictsOf(
      [direct, scenarioOf({ name: "tools/list", path: "gateway", method: "tools/list" })],
      criteria,
    );
    match(verdict?.failures.join("\n") ?? "", /invalid direct baseline: no baseline/u);
  });

  it("counts only answers 200 towards the rate, not aborted calls", () => {
    const failures = failuresOf({
      load: { ...direct.load, achieved: 500, statuses: { "200": 14_000 }, aborted: 1_000 },
      delivery: { ...delivered, audited: 14_000, outcomes: { "allowed/succeeded": 14_000 } },
    });
    match(failures.join("\n"), /466\.7 answers\/s of 500\/s/u);
  });

  it("fails when answered calls and succeeded records differ, or events are missing or twice", () => {
    const failures = failuresOf({
      delivery: {
        ...delivered,
        outcomes: { "allowed/succeeded": 14_999, "allowed/failed": 1 },
        atPlatform: 14_999,
        duplicatesAtPlatform: 1,
        delivered: 14_998,
        missing: 2,
        duplicates: 1,
        completeAfterSeconds: null,
      },
    }).join("\n");
    match(failures, /calls not recorded as succeeded/u);
    match(failures, /15000 calls answered, 14999 recorded as succeeded/u);
    match(failures, /1 events not at the platform/u);
    match(failures, /1 events received twice by the platform/u);
    match(failures, /2 of 15000 events not delivered within 60 s/u);
    match(failures, /1 events delivered twice/u);
  });

  it("fails when the last event arrived after the bound", () => {
    match(
      failuresOf({ delivery: { ...delivered, completeAfterSeconds: 61 } }).join("\n"),
      /not delivered within 60 s/u,
    );
  });

  it("fails when the backlog grew during the window or was not sampled", () => {
    const growing = direct.backlog.map((sample) => ({ ...sample, gatewayOutbox: sample.second * 100 }));
    match(failuresOf({ backlog: growing }).join("\n"), /the event backlog grew by 3000/u);
    match(failuresOf({ backlog: direct.backlog.slice(0, 3) }).join("\n"), /3 backlog samples in the window/u);
  });

  it("fails the horizontal check when one instance took no calls", () => {
    const twice = scenarioOf({ name: "direct x2", path: "direct", instances: 2 });
    const failures = failuresOf(
      { instances: 2, cpuMsPerCall: { "mcp-gateway": 2, "mcp-gateway/1": 2 } },
      twice,
    ).join("\n");
    match(failures, /not every gateway instance took calls/u);
  });
});
