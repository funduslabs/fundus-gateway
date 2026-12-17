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
import { callApi, connectClient, expectStatus, sendRequest } from "@fundusstack/mcp-gateway-installation";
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
): Promise<{ status: number; result?: Record<string, unknown>; error?: unknown; body?: string }> {
  const { headers, body } = mcpRequestOf(method, accessToken);
  const response = await sendRequest({
    method: "POST",
    url,
    headers: Object.fromEntries(headers.map((header) => header.split(": ") as [string, string])),
    body,
  });
  const message = response.headers["content-type"]?.startsWith("text/event-stream")
    ? response.text
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice("data:".length).trim())
        .findLast((data) => data.includes('"id"'))
    : response.text;
  try {
    return { status: response.status, ...(JSON.parse(message ?? "") as object) };
  } catch {
    return { status: response.status, body: response.text.slice(0, 500) };
  }
}

/** Waits until `tools/call` succeeds through the gateway several times in a row, e.g. after a restart. */
async function awaitCallPath(url: string, accessToken: string): Promise<void> {
  const deadline = Date.now() + 120_000;
  for (let successes = 0; successes < CONSECUTIVE_SUCCESSES;) {
    const answer = await callOnce(url, "tools/call", accessToken).catch((error: unknown) => ({
      status: 0,
      error: String(error),
    }));
    successes =
      answer.status === 200 && "result" in answer && answer.result !== undefined ? successes + 1 : 0;
    if (Date.now() > deadline) throw new Error(`tools/call does not succeed: ${JSON.stringify(answer)}`);
    if (successes === 0) await delay(1000);
  }
}

/** Waits until `count` replicas of `service` are healthy. */
async function awaitHealthy(service: string, count: number): Promise<void> {
  const deadline = Date.now() + 180_000;
  for (;;) {
    const health = (await compose("ps", "--format", "{{.Health}}", service)).trim().split("\n");
    if (health.length === count && health.every((state) => state === "healthy")) return;
    if (Date.now() > deadline)
      throw new Error(`${service} has no ${count} healthy replicas: ${health.join(", ")}`);
    await delay(2000);
  }
}

await database`create extension if not exists pg_stat_statements`;
await spiceDbDatabase`create extension if not exists pg_stat_statements`;

console.log("Setting up the installation");
const installation = await setUpInstallation();
const { consoleSession } = installation;
expectStatus(
  await callApi({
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
  }),
  201,
  "Granting the stub's tools to the owner",
);
const setup = expectStatus<{ data: { attributes: { mcpUrl: string } } }>(
  await callApi({
    path: `/api/mcp-gateway/v1/catalog/virtual-servers/${installation.virtualServerId}/client-setup`,
    jar: consoleSession,
  }),
  200,
  "The client setup",
);
const mcpUrl = setup.data.attributes.mcpUrl;
const client = await connectClient(mcpUrl, consoleSession);
await awaitCallPath(mcpUrl, await client.accessToken());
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
  throw new Error(`The stub refuses the benchmark's call: ${JSON.stringify(direct)}`);

/**
 * Reads `/version` of the gateway instance it runs in, over mutual TLS with
 * the instance's own certificate (`http.tls` of the bundle).
 */
const VERSION_OVER_MTLS = `const https = require("node:https"), tls = require("node:tls"), fs = require("node:fs");
const file = (name) => fs.readFileSync("/run/fundus/tls/" + name);
https.get("https://127.0.0.1:3000/version", { cert: file("tls.crt"), key: file("tls.key"), ca: file("ca.crt"),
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
): Promise<void> {
  const token = path === "gateway" ? await client.accessToken() : undefined;
  const result = await measure({
    name,
    method,
    path,
    instances,
    rate,
    url: path === "gateway" ? mcpUrl : settings.stubUrl,
    request: mcpRequestOf(method, token),
    database,
    spiceDbDatabase,
    virtualServerId: installation.virtualServerId,
  });
  const { p50, p95, p99 } = result.load.latencyMs;
  console.log(`  ${result.load.statuses["200"] ?? 0} answered 200, p50 ${p50} p95 ${p95} p99 ${p99} ms`);
  results.push(result);
}

/** A failure that ended the run early; the scenarios before it are still reported. */
let aborted: string | undefined;
try {
  await scenario("direct", "tools/call", "direct", 1, settings.rate);
  await scenario("direct tools/list", "tools/list", "direct", 1, settings.rate);
  await scenario("tools/list", "tools/list", "gateway", 1, settings.rate);
  await scenario("tools/call", "tools/call", "gateway", 1, settings.rate);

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
  await awaitHealthy("mcp-gateway", 2);
  // The platform's gateway forwards to the MCP gateway's instances on the connections it keeps: restarted,
  // it spreads the calls over both.
  await compose("restart", "gateway");
  await awaitHealthy("gateway", 1);
  await awaitCallPath(mcpUrl, await client.accessToken());
  await scenario("direct x2", "tools/call", "direct", 2, settings.rate * 2);
  await scenario("tools/call x2", "tools/call", "gateway", 2, settings.rate * 2);
} catch (error) {
  aborted = error instanceof Error ? error.message : String(error);
  console.error(`The run ended early: ${aborted}`);
} finally {
  await database.end();
  await spiceDbDatabase.end();
}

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
