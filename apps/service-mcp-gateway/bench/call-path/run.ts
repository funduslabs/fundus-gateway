/**
 * @file The benchmark of the call path (`../README.md`), run by
 * `run.sh` against the bundle with one gateway instance: the
 * first run of the installation (`setUpInstallation.ts`), a grant of the stub's tool and an MCP
 * client with an OAuth access token;
 * then the `direct` baselines of `tools/call` and `tools/list`, `tools/list`
 * and `tools/call` through the gateway at the rate, the gateway
 * scaled to two instances, and `direct` and `tools/call` at twice the
 * rate. Writes `results.json` and `summary.md` and exits with 1 when a
 * check failed.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import postgres from "postgres";
import { attempt, attemptSync, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  callApi,
  connectClient,
  expectStatus,
  type IInstallationError,
  sendRequest,
} from "@fundusstack/mcp-gateway-installation";
import { compose } from "./collectors.ts";
import { mcpRequestOf } from "./loadTest.ts";
import { measure, type ScenarioResult } from "./measure.ts";
import { summaryOf, verdictsOf } from "./report.ts";
import { settings } from "./settings.ts";
import { setUpInstallation } from "./setUpInstallation.ts";

/** Answers in a row the call path must give before a scenario starts: more than the platform replicas. */
const CONSECUTIVE_SUCCESSES = 8;

const database = postgres(settings.postgresUrl, { max: 4, onnotice: () => {} });
const spiceDbDatabase = postgres(settings.spiceDbPostgresUrl, { max: 2, onnotice: () => {} });

/**
 * Sends one MCP request to the bundle and returns its JSON-RPC answer: the
 * body, or the last message of an event stream.
 */
async function callOnce(
  url: string,
  method: "tools/list" | "tools/call",
  accessToken: string,
): Promise<IResult<{ status: number; result?: Record<string, unknown>; body?: string }, IInstallationError>> {
  const { headers, body } = mcpRequestOf(method, accessToken);
  const sent = await sendRequest({
    method: "POST",
    url,
    headers: Object.fromEntries(headers.map((header) => header.split(": ") as [string, string])),
    body,
  });
  if (!sent.isOk) return sent;
  const response = sent.value;
  const message = response.headers["content-type"]?.startsWith("text/event-stream")
    ? response.text
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice("data:".length).trim())
        .findLast((data) => data.includes('"id"'))
    : response.text;
  const parsed = attemptSync(() => JSON.parse(message ?? "") as object);
  return ok(
    parsed.isOk
      ? { status: response.status, ...parsed.value }
      : { status: response.status, body: response.text.slice(0, 500) },
  );
}

/** Waits until `tools/call` succeeds through the gateway several times in a row, e.g. after a restart. */
async function awaitCallPath(url: string, accessToken: string): Promise<IResult<void, IInstallationError>> {
  const deadline = Date.now() + 120_000;
  for (let successes = 0; successes < CONSECUTIVE_SUCCESSES;) {
    const called = await callOnce(url, "tools/call", accessToken);
    const answer = called.isOk ? called.value : { status: 0, error: called.error.detail };
    successes =
      answer.status === 200 && "result" in answer && answer.result !== undefined ? successes + 1 : 0;
    if (Date.now() > deadline)
      return err({ detail: `tools/call does not succeed: ${JSON.stringify(answer)}` });
    if (successes === 0) await delay(1000);
  }
  return ok(undefined);
}

/** Waits until `count` replicas of `service` are healthy. */
async function awaitHealthy(service: string, count: number): Promise<IResult<void, IInstallationError>> {
  const deadline = Date.now() + 180_000;
  for (;;) {
    // `docker compose` rejects when it fails.
    const listed = await attempt(() => compose("ps", "--format", "{{.Health}}", service));
    if (!listed.isOk) return err({ detail: `docker compose ps ${service} failed.`, cause: listed.error });
    const health = listed.value.trim().split("\n");
    if (health.length === count && health.every((state) => state === "healthy")) return ok(undefined);
    if (Date.now() > deadline)
      return err({ detail: `${service} has no ${count} healthy replicas: ${health.join(", ")}` });
    await delay(2000);
  }
}

/** Ends the run before any scenario: the setup failed. */
function exitWith(error: IInstallationError): never {
  console.error(`The setup failed: ${error.detail}`);
  process.exit(1);
}

await database`create extension if not exists pg_stat_statements`;
await spiceDbDatabase`create extension if not exists pg_stat_statements`;

console.log("Setting up the installation");
const setUp = await setUpInstallation();
if (!setUp.isOk) exitWith(setUp.error);
const installation = setUp.value;
const { consoleSession } = installation;
const granted = await callApi({
  method: "POST",
  path: "/api/mcp-gateway/v1/permissions",
  jar: consoleSession,
  body: {
    data: {
      type: "permissions",
      attributes: { access: "tools", subject: { type: "user", id: installation.ownerId } },
      relationships: { server: { data: { type: "servers", id: installation.serverId } } },
    },
  },
});
if (!granted.isOk) exitWith(granted.error);
const grant = expectStatus(granted.value, 201, "Granting the stub's tools to the owner");
if (!grant.isOk) exitWith(grant.error);
const setupAnswer = await callApi({
  path: `/api/mcp-gateway/v1/catalog/virtual-servers/${installation.virtualServerId}/client-setup`,
  jar: consoleSession,
});
if (!setupAnswer.isOk) exitWith(setupAnswer.error);
const setup = expectStatus<{ data: { attributes: { mcpUrl: string } } }>(
  setupAnswer.value,
  200,
  "The client setup",
);
if (!setup.isOk) exitWith(setup.error);
const mcpUrl = setup.value.data.attributes.mcpUrl;
const connected = await connectClient(mcpUrl, consoleSession);
if (!connected.isOk) exitWith(connected.error);
const client = connected.value;
const firstToken = await client.accessToken();
if (!firstToken.isOk) exitWith(firstToken.error);
const callPath = await awaitCallPath(mcpUrl, firstToken.value);
if (!callPath.isOk) exitWith(callPath.error);
// The baseline goes straight to the stub (`sendRequest` only reaches the bundle's origin).
const stubRequest = mcpRequestOf("tools/call");
const direct = (await (
  await fetch(settings.stubUrl, {
    method: "POST",
    headers: Object.fromEntries(stubRequest.headers.map((header) => header.split(": ") as [string, string])),
    body: stubRequest.body,
  })
).json()) as { result?: unknown };
if (direct.result === undefined)
  exitWith({ detail: `The stub refuses the benchmark's call: ${JSON.stringify(direct)}` });

/**
 * Reads `/api/mcp-gateway/v1/version` of the gateway instance it runs in, over mutual TLS with
 * the instance's own certificate (`http.tls` of the bundle).
 */
const VERSION_OVER_MTLS = `const https = require("node:https"), tls = require("node:tls"), fs = require("node:fs");
const file = (name) => fs.readFileSync("/run/fundus/tls/" + name);
https.get("https://127.0.0.1:3000/api/mcp-gateway/v1/version", { cert: file("tls.crt"), key: file("tls.key"), ca: file("ca.crt"),
  checkServerIdentity: (_, certificate) => tls.checkServerIdentity("mcp-gateway", certificate) }, (response) => {
  let body = ""; response.on("data", (chunk) => (body += chunk)); response.on("end", () => process.stdout.write(body));
}).on("error", () => process.exit(1));`;

const versions = {
  gateway: (
    await compose("exec", "-T", "--index", "1", "mcp-gateway", "node", "-e", VERSION_OVER_MTLS)
  ).trim(),
  images: (await compose("images", "--format", "json")).trim(),
};
const results: ScenarioResult[] = [];

/** Runs a scenario with a fresh access token (tokens expire). */
async function scenario(
  name: string,
  method: "tools/list" | "tools/call",
  path: "direct" | "gateway",
  instances: number,
  rate: number,
): Promise<IResult<void, IInstallationError>> {
  const token = path === "gateway" ? await client.accessToken() : ok(undefined);
  if (!token.isOk) return token;
  const result = await measure({
    name,
    method,
    path,
    instances,
    rate,
    url: path === "gateway" ? mcpUrl : settings.stubUrl,
    request: mcpRequestOf(method, token.value),
    database,
    spiceDbDatabase,
    virtualServerId: installation.virtualServerId,
  });
  const { p50, p95, p99 } = result.load.latencyMs;
  console.log(`  ${result.load.statuses["200"] ?? 0} answered 200, p50 ${p50} p95 ${p95} p99 ${p99} ms`);
  results.push(result);
  return ok(undefined);
}

/** Runs every scenario in turn; the first failure ends the run, the scenarios before it are still reported. */
async function runScenarios(): Promise<IResult<void, IInstallationError>> {
  for (const [name, method, path] of [
    ["direct", "tools/call", "direct"],
    ["direct tools/list", "tools/list", "direct"],
    ["tools/list", "tools/list", "gateway"],
    ["tools/call", "tools/call", "gateway"],
  ] as const) {
    const ran = await scenario(name, method, path, 1, settings.rate);
    if (!ran.isOk) return ran;
  }

  // Two instances: the platform's connections to the gateway are opened again, so both get calls.
  console.log("Scaling the gateway to two instances");
  await compose(
    "up",
    "-d",
    "--no-build",
    "--no-deps",
    "--no-recreate",
    "--scale",
    "mcp-gateway=2",
    "mcp-gateway",
  );
  const scaled = await awaitHealthy("mcp-gateway", 2);
  if (!scaled.isOk) return scaled;
  // The platform's gateway forwards to the MCP gateway's instances on the connections it keeps: restarted,
  // it spreads the calls over both.
  await compose("restart", "gateway");
  const restarted = await awaitHealthy("gateway", 1);
  if (!restarted.isOk) return restarted;
  const token = await client.accessToken();
  if (!token.isOk) return token;
  const ready = await awaitCallPath(mcpUrl, token.value);
  if (!ready.isOk) return ready;
  const directTwice = await scenario("direct x2", "tools/call", "direct", 2, settings.rate * 2);
  if (!directTwice.isOk) return directTwice;
  return scenario("tools/call x2", "tools/call", "gateway", 2, settings.rate * 2);
}

// `measure` and `docker compose` reject when a query, a container or the load generator fails.
const ran = await attempt(runScenarios);
/** A failure that ended the run early; the scenarios before it are still reported. */
const aborted = !ran.isOk
  ? ran.error instanceof Error
    ? ran.error.message
    : String(ran.error)
  : ran.value.isOk
    ? undefined
    : ran.value.error.detail;
if (aborted !== undefined) console.error(`The run ended early: ${aborted}`);
await database.end();
await spiceDbDatabase.end();

const verdicts = verdictsOf(results, settings);
const environment = {
  settings: { ...settings, postgresUrl: undefined, spiceDbPostgresUrl: undefined, spiceDb: undefined },
  platformReplicas: process.env["PLATFORM_REPLICAS"],
  commit: process.env["GITHUB_SHA"],
  runner: process.env["BENCH_RUNNER"] ?? "local",
  cpus: availableParallelism(),
  versions,
  ...(aborted === undefined ? {} : { aborted }),
};
mkdirSync(settings.resultsDir, { recursive: true });
writeFileSync(
  join(settings.resultsDir, "results.json"),
  `${JSON.stringify({ at: new Date().toISOString(), environment, verdicts, results }, null, 2)}\n`,
);
const summary = summaryOf({
  results,
  verdicts,
  environment,
  settings,
  ...(aborted === undefined ? {} : { aborted }),
});
writeFileSync(join(settings.resultsDir, "summary.md"), summary);
console.log(summary);
console.log(`Results in ${settings.resultsDir}`);
// A complete run leaves a marker, so the nightly run skips a commit it measured whatever the verdict.
if (aborted === undefined) writeFileSync(join(settings.resultsDir, "complete"), `${settings.rate}\n`);
if (aborted !== undefined || verdicts.some((verdict) => verdict.failures.length > 0)) process.exitCode = 1;
