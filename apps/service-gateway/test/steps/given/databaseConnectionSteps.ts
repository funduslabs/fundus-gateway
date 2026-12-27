import { ok, strictEqual } from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { Given, Then, When } from "@cucumber/cucumber";
import { readJsonPointer } from "@fundusstack/testing-sdk/steps";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { sendMcpMessage } from "../../support/http/sendMcpMessage.ts";
import { sendToGateway } from "../../support/http/sendToGateway.ts";
import { mcpRequestOf } from "../../support/mcpRequestOf.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { waitForReadiness } from "../../support/service/waitForReadiness.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";

/** How long all calls at the same time may take together. */
const CALLS_TIMEOUT_MS = 30_000;

/** How long the requests may take until each holds a connection and waits for the writers' lock. */
const BLOCKED_TIMEOUT_MS = 10_000;

/** The longest a scenario holds the writers' lock, also when it fails before it releases it. */
const LOCK_LIMIT_MS = 15_000;

/** The tenant writers' lock a scenario holds, and the requests that wait for it. */
interface HeldLock {
  readonly release: AbortController;
  /** Settles once the lock is free. */
  readonly released: Promise<void>;
  /** Settles once every request that waited for the lock is answered. */
  readonly requests: Promise<unknown>;
  /** How many exchanges the scenario had when it released the lock. */
  exchangesBefore: number;
}

/** The lock of each scenario that holds one. */
const heldLocks = new WeakMap<GatewayWorld, HeldLock>();

Given(
  "a gateway with {int} database connections, each waited for at most {string}",
  { timeout: 120_000 },
  async function (this: GatewayWorld, poolSize: number, connectionTimeout: string) {
    const { environment } = this;
    const name = `connections-${this.replicas.length + 1}`;
    const configFile = writeTestConfig({
      postgres: environment.postgres,
      valkey: environment.valkey,
      fakePlatform: environment.fakePlatform,
      journal: environment.journal,
      directory: environment.runDirectory,
      name,
      database: { poolSize, connectionTimeout },
      // Longer than any run: the checker takes no connection after its first round.
      definitionChecks: { interval: "1h", poll: "1d" },
    });
    const replica = await startGateway({ configFile, runDirectory: environment.runDirectory, name });
    this.replicas.push(replica);
    await waitForReadiness(replica.port);
    this.target = replica;
  },
);

When(
  "{string} {int} times and {string} once call the MCP tool {string} at {string} on that gateway at the same time",
  { timeout: CALLS_TIMEOUT_MS + 5_000 },
  async function (
    this: GatewayWorld,
    name: string,
    times: number,
    other: string,
    tool: string,
    path: string,
  ) {
    const body = mcpRequestOf("tools/call", { name: tool, arguments: {} });
    this.exchanges = [];
    const calls = [...Array.from({ length: times }, () => name), other].map((caller) =>
      sendMcpMessage(this, { name: caller, path, body, direct: true }),
    );
    const deadline = new AbortController();
    const outcome = await Promise.race([
      Promise.all(calls).then(() => "answered" as const),
      sleep(CALLS_TIMEOUT_MS, "late" as const, { signal: deadline.signal }),
    ]);
    deadline.abort();
    strictEqual(outcome, "answered", `Only ${this.exchanges.length} of ${calls.length} calls were answered.`);
  },
);

Then("all {int} calls at the same time were completed", function (this: GatewayWorld, count: number) {
  strictEqual(this.exchanges.length, count);
  for (const { response } of this.exchanges) {
    const last = response.text
      .split("\n")
      .filter((line) => line.startsWith("data: "))
      .at(-1);
    const message: unknown = last === undefined ? undefined : JSON.parse(last.slice("data: ".length));
    strictEqual(
      message === undefined ? undefined : readJsonPointer(message, "/result/resultType"),
      "complete",
      response.text,
    );
  }
});

When(
  "something holds the writers' lock of {string} while {string} calls {word} {string} {int} times on that gateway",
  async function (
    this: GatewayWorld,
    organization: string,
    name: string,
    method: string,
    path: string,
    times: number,
  ) {
    // Every transaction of a tenant takes this lock shared, so it keeps its connection until the lock is free.
    const key = `fundus-tenant-writers:${requireOrganization(this, organization).tenantId}`;
    const release = new AbortController();
    let released: Promise<void> = Promise.resolve();
    await new Promise<void>((resolve, reject) => {
      released = useDatabase(this.databaseUrl, async (sql) => {
        await sql.begin(async (transaction) => {
          await transaction`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
          resolve();
          await sleep(LOCK_LIMIT_MS, undefined, { signal: release.signal }).catch(() => {});
        });
      });
      released.catch(reject);
    });
    const bearerToken = await this.fakePlatform.mintProductJwt({
      principalId: requirePrincipal(this, name).id,
    });
    const requests = Promise.all(
      Array.from({ length: times }, () => sendToGateway(this, { method, path, bearerToken })),
    );
    heldLocks.set(this, { release, released, requests, exchangesBefore: 0 });
    await waitUntilBlocked(this, times);
  },
);

/** Waits until `count` transactions wait for an advisory lock, each with its connection. */
async function waitUntilBlocked(world: GatewayWorld, count: number): Promise<void> {
  const deadline = Date.now() + BLOCKED_TIMEOUT_MS;
  await useDatabase(world.databaseUrl, async (sql) => {
    for (;;) {
      const [row] = await sql<{ waiting: number }[]>`
        select count(*)::int as waiting from pg_locks where locktype = 'advisory' and not granted`;
      if (row?.waiting === count) return;
      if (Date.now() > deadline)
        throw new Error(`${row?.waiting} transactions wait for the lock, not ${count}.`);
      await sleep(50);
    }
  });
}

When("the writers' lock is released", async function (this: GatewayWorld) {
  const held = requireHeldLock(this);
  held.exchangesBefore = this.exchanges.length;
  held.release.abort();
  await held.released;
});

Then(
  "the {int} requests that held the connections were answered with the status {int}",
  async function (this: GatewayWorld, count: number, status: number) {
    const held = requireHeldLock(this);
    await held.requests;
    const answered = this.exchanges.slice(held.exchangesBefore);
    strictEqual(answered.length, count);
    for (const { response } of answered) strictEqual(response.status, status, response.text);
  },
);

Then(
  "the metric {string} of that gateway counts a timeout of the pool {string}",
  async function (this: GatewayWorld, metric: string, pool: string) {
    const port = this.target?.prometheusPort;
    ok(port !== undefined, "The scenario started no gateway.");
    const response = await fetch(`http://127.0.0.1:${port}/metrics`);
    const text = await response.text();
    const sample = text
      .split("\n")
      .find((line) => line.startsWith(metric) && line.includes(`db_client_connection_pool_name="${pool}"`));
    ok(sample !== undefined, `The metrics do not list ${metric} of ${pool}.`);
    ok(Number(sample.slice(sample.lastIndexOf("} ") + 2).split(" ")[0]) > 0, sample);
  },
);

/** The lock the scenario holds. */
function requireHeldLock(world: GatewayWorld): HeldLock {
  const held = heldLocks.get(world);
  if (held === undefined) throw new Error("The scenario holds no writers' lock.");
  return held;
}
