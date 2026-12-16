import { Given } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import type { TestConfigInput } from "../../support/interfaces/TestConfigInput.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { waitForReadiness } from "../../support/service/waitForReadiness.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";
import { callVaultAsRoot } from "../../support/vault/callVaultAsRoot.ts";

/** The transit key of the test Vault that holds the master key (`aes256-gcm96`). */
const TRANSIT_KEY = "fundus-test-master";

/**
 * Starts a gateway with another `keyManagement` on the shared dependencies,
 * waits until it is ready, and points the fake platform's proxy and the
 * scenario's direct requests at it; the hooks point the proxy back and stop
 * it after the scenario. Like the provider gateways, it keeps off the shared
 * gateway's definition checks: the shared gateway cannot unwrap data keys
 * that this one wrapped with another master key, and its failed checks leave
 * a server's last check as it was, which a call through this gateway, with
 * its interval of an hour, still counts as recent.
 */
async function useKeyManagementGateway(
  world: GatewayWorld,
  keyManagement: NonNullable<TestConfigInput["keyManagement"]> | null,
): Promise<void> {
  const { environment } = world;
  const name = `key-management-${world.replicas.length + 1}`;
  const configFile = writeTestConfig({
    postgres: environment.postgres,
    valkey: environment.valkey,
    fakePlatform: environment.fakePlatform,
    journal: environment.journal,
    directory: environment.runDirectory,
    name,
    keyManagement,
    // Longer than any run: the checker claims nothing after its first round.
    definitionChecks: { interval: "1h", poll: "1d" },
  });
  const replica = await startGateway({ configFile, runDirectory: environment.runDirectory, name });
  world.replicas.push(replica);
  await waitForReadiness(replica.port);
  world.target = replica;
  world.fakePlatform.setProductUrl(`http://127.0.0.1:${replica.port}`);
  world.proxiedToReplica = true;
}

Given(
  "a gateway with the master keys {string} of which {string} is active",
  { timeout: 120_000 },
  async function (this: GatewayWorld, keyIds: string, active: string) {
    await useKeyManagementGateway(this, {
      type: "file",
      active,
      keyIds: keyIds.split(",").map((keyId) => keyId.trim()),
    });
  },
);

Given(
  "a gateway with its master key in the transit engine of Vault",
  { timeout: 120_000 },
  async function (this: GatewayWorld) {
    const { vault } = this.environment;
    // Set up once per run: the engine and the key stay for the run's other scenarios.
    const mounts = await callVaultAsRoot(vault, "GET", "sys/mounts");
    if (mounts?.["transit/"] === undefined) {
      await callVaultAsRoot(vault, "POST", "sys/mounts/transit", { type: "transit" });
    }
    await callVaultAsRoot(vault, "POST", `transit/keys/${TRANSIT_KEY}`, { type: "aes256-gcm96" });
    await useKeyManagementGateway(this, {
      type: "transit",
      address: vault.url,
      key: TRANSIT_KEY,
      token: vault.rootToken,
    });
  },
);

Given("a gateway without key management", { timeout: 120_000 }, async function (this: GatewayWorld) {
  await useKeyManagementGateway(this, null);
});
