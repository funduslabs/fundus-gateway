/**
 * @file Cucumber hooks: one environment per Cucumber process (containers,
 * fake platform, gateway), a fresh fake platform and empty gateway tables
 * per scenario, the last
 * exchanges and the gateway log of a failed scenario printed to stderr
 * (the progress formatter does not show attachments), and the extra
 * gateway containers, stub MCP servers and stub authorization servers of a
 * scenario stopped after it, and the definition checks of its servers
 * dropped, with the fake platform's proxy pointed back at the shared
 * gateway.
 */
import {
  After,
  AfterAll,
  Before,
  BeforeAll,
  setDefaultTimeout,
  setWorldConstructor,
  Status,
} from "@cucumber/cucumber";
import { formatExchange, useDatabase } from "@fundusstack/testing";
import { readFileSync } from "node:fs";
import { GatewayWorld } from "./GatewayWorld.ts";
import { withoutCredentials } from "./http/withoutCredentials.ts";
import { resetGatewayData } from "./resetGatewayData.ts";
import { startEnvironment } from "./startEnvironment.ts";
import { stopEnvironment } from "./stopEnvironment.ts";
import { testEnvironment } from "./testEnvironment.ts";

/** Default time limit of a step, in milliseconds. */
const STEP_TIMEOUT_MS = 20_000;

/** Time limit for starting the environment, including the first image pulls. */
const START_TIMEOUT_MS = 300_000;

/** Number of gateway log lines printed for a failed scenario. */
const LOG_LINES = 40;

setWorldConstructor(GatewayWorld);
setDefaultTimeout(STEP_TIMEOUT_MS);

BeforeAll({ timeout: START_TIMEOUT_MS }, async () => {
  testEnvironment.set(await startEnvironment());
});

Before(async function (this: GatewayWorld, { pickle }) {
  this.isRealPlatform = pickle.tags.some((tag) => tag.name === "@platform");
  await Promise.all([
    this.fakePlatform.reset(),
    resetGatewayData(this.environment),
    this.environment.stubs.clearWayOutCalls(),
  ]);
});

After(function (this: GatewayWorld, { result }) {
  if (result?.status !== Status.FAILED) return;
  const service = this.target ?? this.service;
  const exchanges = this.exchanges.slice(-3).map(withoutCredentials).map(formatExchange);
  const log = readFileSync(service.logFile, "utf8").trimEnd().split("\n").slice(-LOG_LINES).join("\n");
  console.error(
    ["", "Last exchanges:", ...exchanges, "", `Gateway log (last ${LOG_LINES} lines):`, log].join("\n\n"),
  );
});

After({ timeout: 30_000 }, async function (this: GatewayWorld) {
  if (this.proxiedToReplica) {
    this.fakePlatform.setProductUrl(`http://127.0.0.1:${this.environment.service.port}`);
  }
  // The scenario's stub servers close now: their servers are no longer checked, so the definition checker
  // works only for the servers of the scenarios still to come (no scenario uses another's servers).
  await useDatabase(this.databaseUrl, (sql) => sql`delete from mcp_gateway.servers_definition_check`);
  await Promise.all([
    ...this.replicas.map((replica) => replica.stop()),
    ...[...this.mcpServers.values()].map((server) => server.close()),
    ...[...this.authorizationServers.values()].map((server) => server.close()),
    ...(this.internalPlatform === undefined ? [] : [this.internalPlatform.close()]),
    ...(this.internalSecretProvider === undefined ? [] : [this.internalSecretProvider.close()]),
  ]);
});

AfterAll({ timeout: 60_000 }, async () => {
  const environment = testEnvironment.take();
  if (environment !== undefined) await stopEnvironment(environment);
});
