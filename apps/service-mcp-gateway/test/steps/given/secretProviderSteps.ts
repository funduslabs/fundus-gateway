import { Given } from "@cucumber/cucumber";
import { useDatabase } from "@fundusstack/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import type { GatewayContainer } from "../../support/interfaces/GatewayContainer.ts";
import { callVaultAsRoot } from "../../support/vault/callVaultAsRoot.ts";
import {
  isolatedProviderGateway,
  providerNames,
  sharedProviderGateway,
} from "../../support/vault/providerGateway.ts";
import { testVaultSecrets } from "../../support/vault/testVaultSecrets.ts";

/**
 * Points the scenario at a gateway with the Vault and Azure Key Vault
 * providers (the shared one, or one of its own that cannot reach the named
 * provider): restores what the test Vault and the Azure Key Vault stub
 * hold, and points the fake platform's proxy and the scenario's direct
 * requests at it; the hooks point the proxy back after the scenario.
 */
async function useProviderGateway(world: GatewayWorld, unreachable?: (typeof providerNames)[number]) {
  const { environment } = world;
  await callVaultAsRoot(environment.vault, "POST", `secret/data/${testVaultSecrets.kvPath}`, {
    data: { token: testVaultSecrets.kvToken },
  });
  environment.azureKeyVault.setSecret(testVaultSecrets.azureSecret, testVaultSecrets.azureToken);
  let gateway: GatewayContainer;
  if (unreachable === undefined) {
    gateway = await sharedProviderGateway(environment);
  } else {
    gateway = await isolatedProviderGateway(
      environment,
      `providers-${world.replicas.length + 1}`,
      unreachable,
    );
    world.replicas.push(gateway);
  }
  world.target = gateway;
  world.fakePlatform.setProductUrl(`http://127.0.0.1:${gateway.port}`);
  world.proxiedToReplica = true;
}

Given(
  "a gateway with the Vault and Azure Key Vault providers",
  { timeout: 90_000 },
  async function (this: GatewayWorld) {
    await useProviderGateway(this);
  },
);

Given(
  "a gateway with the Vault and Azure Key Vault providers that cannot reach {string}",
  { timeout: 60_000 },
  async function (this: GatewayWorld, provider: string) {
    const unreachable = providerNames.find((candidate) => candidate === provider);
    if (unreachable === undefined)
      throw new Error(`Unknown provider "${provider}"; use ${providerNames.join(", ")}.`);
    await useProviderGateway(this, unreachable);
  },
);

Given("the Vault secret {string} was deleted", async function (this: GatewayWorld, path: string) {
  await callVaultAsRoot(this.environment.vault, "DELETE", `secret/metadata/${path}`);
});

Given("the Azure Key Vault secret {string} was deleted", function (this: GatewayWorld, name: string) {
  this.environment.azureKeyVault.deleteSecret(name);
});

Given(
  "the gateway's access to the Azure Key Vault secret {string} was withdrawn",
  function (this: GatewayWorld, name: string) {
    this.environment.azureKeyVault.forbidSecret(name);
  },
);

Given(
  "the credential reference of the server {string} now is {string}",
  async function (this: GatewayWorld, valueName: string, reference: string) {
    // As if it had been configured before the vault changed: the API resolves a new reference first.
    await useDatabase(
      this.environment.postgres.url,
      (sql) => sql`
        update mcp_gateway.servers_server
        set credential_reference = ${reference}, credential_injection = 'authorization_bearer',
          credential_header_name = null, credential_updated_at = now()
        where id = ${this.values.get(valueName) ?? ""}`,
    );
  },
);
