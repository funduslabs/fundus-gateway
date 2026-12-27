import { Given } from "@cucumber/cucumber";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import type { GatewayContainer } from "../../support/interfaces/GatewayContainer.ts";
import type { TestConfigInput } from "../../support/interfaces/TestConfigInput.ts";
import type { UnreachableDependency } from "../../support/interfaces/UnreachableDependency.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { waitForReadiness } from "../../support/service/waitForReadiness.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";

/** The dependencies a second gateway can be cut off from. */
const DEPENDENCIES: readonly UnreachableDependency[] = ["platform", "database", "valkey"];

/** Starts a second gateway on the shared dependencies, ready to serve the scenario. */
async function startSecondGateway(
  world: GatewayWorld,
  input: Pick<TestConfigInput, "defaultTelemetry" | "upstream">,
): Promise<GatewayContainer> {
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
  return replica;
}

/**
 * The present time of the database, whose machine also runs the gateways that stamp the requests. The clock of the
 * test process may be behind it: a request opened just before that time would count as opened after it.
 */
async function databaseTimeOf(world: GatewayWorld): Promise<Date> {
  const [row] = await useDatabase(
    world.databaseUrl,
    (sql) => sql<{ at: Date }[]>`select clock_timestamp() as at`,
  );
  if (row === undefined) throw new Error("The database did not tell its time.");
  return row.at;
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
  "a second gateway with the upstream settings {string}, which takes the direct calls",
  { timeout: 120_000 },
  async function (this: GatewayWorld, settings: string) {
    this.target = await startSecondGateway(this, {
      upstream: JSON.parse(settings) as Record<string, unknown>,
    });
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
      reidentification: { restoredAt: (await databaseTimeOf(this)).toISOString() },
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
