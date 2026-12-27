import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { Given, Then, When } from "@cucumber/cucumber";
import { interpolate, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

/** Time the gateway's stdout needs to reach its log file. */
const LOG_FLUSH_MS = 300;

/** A UUID or a platform ID (`usr_…`, `ten_…`): what no metric attribute may hold. */
const ID_PATTERN =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[a-z]{3}_[A-Za-z0-9]+)$/u;

/** The log of the scenario's gateway. */
function logOf(world: GatewayWorld): string {
  return readFileSync((world.target ?? world.environment.service).logFile, "utf8");
}

/** The JSON log entries of the scenario's gateway after `offset` characters. */
function logEntriesAfter(world: GatewayWorld, offset: number): Record<string, unknown>[] {
  return logOf(world)
    .slice(offset)
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

Then("the response has no header {string}", function (this: GatewayWorld, name: string) {
  const { response } = requireLastExchange(this);
  strictEqual(response.headers[name.toLowerCase()], undefined, `The response has the header ${name}.`);
});

Then("the gateway logged nothing for the last request", async function (this: GatewayWorld) {
  const traceresponse = requireLastExchange(this).response.headers["traceresponse"];
  ok(traceresponse !== undefined, "The response names no trace.");
  const traceId = traceresponse.split("-")[1] ?? "";
  await sleep(LOG_FLUSH_MS);
  const entries = logOf(this)
    .split("\n")
    .filter((line) => line.includes(traceId));
  deepStrictEqual(entries, [], "The gateway logged the request.");
});

Given("I note the end of the gateway's log", function (this: GatewayWorld) {
  this.values.set("logOffset", String(logOf(this).length));
});

Then(
  "the gateway logged {string} since, with:",
  async function (this: GatewayWorld, message: string, fields: string) {
    await sleep(LOG_FLUSH_MS);
    const expected = JSON.parse(interpolate(fields, this.values)) as Record<string, unknown>;
    const entries = logEntriesAfter(this, Number(this.values.get("logOffset") ?? 0)).filter(
      (entry) => entry["msg"] === message,
    );
    ok(entries.length > 0, `The gateway did not log "${message}".`);
    for (const entry of entries) {
      for (const [name, value] of Object.entries(expected))
        strictEqual(entry[name], value, `${name} of "${message}"`);
    }
  },
);

When(
  "I read the metrics at {string} in the second gateway's container",
  async function (this: GatewayWorld, url: string) {
    const gateway = this.replicas.at(-1);
    if (gateway === undefined) throw new Error("No second gateway runs.");
    const response = await fetch(gateway.insideUrl(url));
    strictEqual(
      response.status,
      200,
      `${url} did not answer in the container: ${await response.clone().text()}`,
    );
    this.values.set("metrics", await response.text());
  },
);

/** The samples of the metrics read last: `<name>{<labels>} <value>`. */
function samplesOf(world: GatewayWorld): string[] {
  const metrics = world.values.get("metrics");
  if (metrics === undefined) throw new Error('No metrics were read: add "When I read the metrics at …".');
  return metrics.split("\n").filter((line) => line !== "" && !line.startsWith("#"));
}

Then("the metrics list {string}", function (this: GatewayWorld, name: string) {
  ok(
    samplesOf(this).some((sample) => sample.startsWith(`${name}{`) || sample.startsWith(`${name} `)),
    `The metrics do not list ${name}.`,
  );
});

Then("no metric attribute holds an ID", function (this: GatewayWorld) {
  for (const sample of samplesOf(this)) {
    const labels = /\{(.*)\}/u.exec(sample)?.[1] ?? "";
    for (const [, name, value] of labels.matchAll(/([^=,{}]+)="((?:[^"\\]|\\.)*)"/gu)) {
      ok(!ID_PATTERN.test(value ?? ""), `The attribute ${name} of "${sample}" holds an ID.`);
    }
  }
});
