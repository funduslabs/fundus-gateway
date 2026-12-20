import { When } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import type { TestConfigInput } from "../../support/interfaces/TestConfigInput.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";
import { testTemplates } from "../../support/testTemplates.ts";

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
  "a gateway starts with the secret provider address {string}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, address: string) {
    await startWithConfig(this, { secretProvider: address });
  },
);

When(
  "a gateway starts with the removed setting {string} as {string}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, setting: string, value: string) {
    await startWithConfig(this, { extraSettings: { [setting]: JSON.parse(value) as unknown } });
  },
);

When(
  "a gateway starts with the way out {string}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, url: string) {
    await startWithConfig(this, { wayOutUrl: url });
  },
);

When("a gateway starts without key management", { timeout: 60_000 }, async function (this: GatewayWorld) {
  await startWithConfig(this, { keyManagement: null });
});

/** Starts a gateway with a changed configuration; a failed start is kept for the `Then` steps. */
async function startWithConfig(
  world: GatewayWorld,
  changes: Partial<Pick<TestConfigInput, "secretProvider">> &
    Pick<
      TestConfigInput,
      "valkeyUrl" | "databaseUrl" | "upstream" | "templates" | "extraSettings" | "keyManagement" | "wayOutUrl"
    >,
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
    secretProvider:
      changes.secretProvider === undefined ? environment.secretProvider.address : changes.secretProvider,
  });
  try {
    const replica = await startGateway({
      configFile,
      runDirectory: environment.runDirectory,
      name,
    });
    world.replicas.push(replica);
  } catch (error) {
    // startGateway fails with the gateway's log when its container exits early.
    world.failedStart = error instanceof Error ? error.message : String(error);
  }
}
