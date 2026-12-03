import { When } from "@cucumber/cucumber";
import { findFreePort } from "@funduslabs/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import type { TestConfigInput } from "../../support/interfaces/TestConfigInput.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";
import { testTemplates } from "../../support/testTemplates.ts";
import { providerSecretsOf } from "../../support/vault/providerSecretsOf.ts";

When(
  /^a gateway starts with the (Valkey|database) URL "([^"]*)"$/,
  { timeout: 60_000 },
  async function (this: GatewayWorld, dependency: string, url: string) {
    await startWithConfig(this, dependency === "Valkey" ? { valkeyUrl: url } : { databaseUrl: url });
  },
);

When(
  "a gateway starts with the upstream settings {string}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, settings: string) {
    await startWithConfig(this, { upstream: JSON.parse(settings) as Record<string, unknown> });
  },
);

When(
  "a gateway starts with the template:",
  { timeout: 60_000 },
  async function (this: GatewayWorld, template: string) {
    await startWithConfig(this, { templates: [JSON.parse(template) as unknown] });
  },
);

When(
  "a gateway starts with two templates of the id {string}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, id: string) {
    const [template] = testTemplates;
    await startWithConfig(this, { templates: [template, { ...template, id }, { ...template, id }] });
  },
);

When(
  "a gateway starts in {word} tenancy with the static secrets {string}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, tenancy: string, entries: string) {
    await startWithConfig(this, { secrets: { tenancy, static: JSON.parse(entries) as unknown[] } });
  },
);

When(
  "a gateway starts with the secret providers changed by {string}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, changes: string) {
    await startWithConfig(this, {
      secrets: providerSecretsOf(this.environment, JSON.parse(changes) as Record<string, never>),
    });
  },
);

/** Starts a gateway with a changed configuration; a failed start is kept for the `Then` steps. */
async function startWithConfig(
  world: GatewayWorld,
  changes: Pick<TestConfigInput, "valkeyUrl" | "databaseUrl" | "upstream" | "templates" | "secrets">,
): Promise<void> {
  const { environment } = world;
  const name = `invalid-config-${world.replicas.length + 1}`;
  const configFile = writeTestConfig({
    postgres: environment.postgres,
    journal: environment.journal,
    valkey: environment.valkey,
    fakePlatform: environment.fakePlatform,
    directory: environment.runDirectory,
    name,
    ...changes,
  });
  try {
    const replica = await startGateway({
      port: await findFreePort(),
      configFile,
      runDirectory: environment.runDirectory,
      v8CoverageDirectory: environment.v8CoverageDirectory,
      name,
    });
    world.replicas.push(replica);
  } catch (error) {
    // startServiceProcess fails with the process's log when it exits early.
    world.failedStart = error instanceof Error ? error.message : String(error);
  }
}
