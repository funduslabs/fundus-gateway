import { Given } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import type { UnreachableDependency } from "../../support/interfaces/UnreachableDependency.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { waitForReadiness } from "../../support/service/waitForReadiness.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";

/** The dependencies a second gateway can be cut off from. */
const DEPENDENCIES: readonly UnreachableDependency[] = ["platform", "database", "valkey"];

/** Starts a second gateway on the shared dependencies, ready to serve the scenario. */
async function startSecondGateway(
  world: GatewayWorld,
  input: { readonly defaultTelemetry?: boolean },
): Promise<void> {
  const { environment } = world;
  const name = `replica-${world.replicas.length + 1}`;
  const configFile = writeTestConfig({
    postgres: environment.postgres,
    valkey: environment.valkey,
    fakePlatform: environment.fakePlatform,
    journal: environment.journal,
    directory: environment.runDirectory,
    name,
    ...input,
  });
  const replica = await startGateway({
    configFile,
    runDirectory: environment.runDirectory,
    name,
  });
  world.replicas.push(replica);
  // A replica serves the scenario only once it reached PostgreSQL and migrated, like the shared one.
  await waitForReadiness(replica.port);
}

Given("a second gateway", { timeout: 120_000 }, async function (this: GatewayWorld) {
  await startSecondGateway(this, {});
});

Given(
  "a second gateway without telemetry settings",
  { timeout: 120_000 },
  async function (this: GatewayWorld) {
    await startSecondGateway(this, { defaultTelemetry: true });
  },
);

Given(
  "a second gateway recording a database restore now",
  { timeout: 120_000 },
  async function (this: GatewayWorld) {
    const { environment } = this;
    const name = `restored-${this.replicas.length + 1}`;
    const configFile = writeTestConfig({
      postgres: environment.postgres,
      valkey: environment.valkey,
      fakePlatform: environment.fakePlatform,
      journal: environment.journal,
      directory: environment.runDirectory,
      name,
      reidentification: { restoredAt: new Date().toISOString() },
    });
    const replica = await startGateway({
      configFile,
      runDirectory: environment.runDirectory,
      name,
    });
    this.replicas.push(replica);
    await waitForReadiness(replica.port);
  },
);

Given(
  "a second gateway that cannot reach the {word}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, dependency: string) {
    const unreachable = DEPENDENCIES.find((candidate) => candidate === dependency);
    if (unreachable === undefined)
      throw new Error(`Unknown dependency "${dependency}"; use ${DEPENDENCIES.join(", ")}.`);
    const { environment } = this;
    const name = `without-${unreachable}-${this.replicas.length + 1}`;
    const configFile = writeTestConfig({
      postgres: environment.postgres,
      journal: environment.journal,
      valkey: environment.valkey,
      fakePlatform: environment.fakePlatform,
      directory: environment.runDirectory,
      name,
      unreachable,
    });
    const replica = await startGateway({
      configFile,
      runDirectory: environment.runDirectory,
      name,
    });
    this.replicas.push(replica);
    this.target = replica;
  },
);

Given(
  "a second gateway with a protected host that does not resolve",
  { timeout: 60_000 },
  async function (this: GatewayWorld) {
    const { environment } = this;
    const name = `unresolved-protected-host-${this.replicas.length + 1}`;
    const configFile = writeTestConfig({
      postgres: environment.postgres,
      journal: environment.journal,
      valkey: environment.valkey,
      fakePlatform: environment.fakePlatform,
      directory: environment.runDirectory,
      name,
      // `.invalid` never resolves (RFC 6761), so the guard never learns all protected addresses.
      upstream: { protectedHosts: ["protected.gateway-test.invalid"] },
    });
    const replica = await startGateway({ configFile, runDirectory: environment.runDirectory, name });
    this.replicas.push(replica);
    this.target = replica;
  },
);
