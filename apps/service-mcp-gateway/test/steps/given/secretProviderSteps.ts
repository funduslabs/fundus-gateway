import { Given } from "@cucumber/cucumber";
import { useDatabase } from "@fundusstack/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { unreachableAddress } from "../../support/service/unreachableAddress.ts";
import { waitForReadiness } from "../../support/service/waitForReadiness.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";

/**
 * Starts a gateway whose `secretProvider` is the given address, or none,
 * waits until it is ready, and points the fake platform's proxy and the
 * scenario's direct requests at it; the hooks point the proxy back and stop
 * it after the scenario. It shares the run's database with the shared
 * gateway but not its secret provider, so neither may take the other's
 * definition checks: each would fail them with `credential_unavailable` and
 * push them back, and a scenario waiting for a check could time out. Its
 * checker runs once, at its start, and the servers it registers are due an
 * hour later; its scenarios wait for no check.
 */
async function useSecretProviderGateway(world: GatewayWorld, secretProvider: string | null): Promise<void> {
  const { environment } = world;
  const name = `secret-provider-${world.replicas.length + 1}`;
  const configFile = writeTestConfig({
    postgres: environment.postgres,
    valkey: environment.valkey,
    journal: environment.journal,
    fakePlatform: environment.fakePlatform,
    secretProvider,
    directory: environment.runDirectory,
    name,
    // Longer than any run: the checker claims nothing after its first round, its servers fall due after it.
    definitionChecks: { interval: "1h", poll: "1d" },
  });
  const gateway = await startGateway({ configFile, runDirectory: environment.runDirectory, name });
  world.replicas.push(gateway);
  await waitForReadiness(gateway.port);
  world.target = gateway;
  world.fakePlatform.setProductUrl(`http://127.0.0.1:${gateway.port}`);
  world.proxiedToReplica = true;
}

Given(
  "a gateway whose secret provider cannot be reached",
  { timeout: 120_000 },
  async function (this: GatewayWorld) {
    await useSecretProviderGateway(this, `http://${unreachableAddress}`);
  },
);

Given("a gateway without a secret provider", { timeout: 120_000 }, async function (this: GatewayWorld) {
  await useSecretProviderGateway(this, null);
});

Given(
  "the secret provider no longer holds {string} for {string}",
  function (this: GatewayWorld, reference: string, organization: string) {
    const { tenantId } = requireOrganization(this, organization);
    this.environment.secretProvider.removeSecret({ tenantId, reference });
  },
);

Given(
  "the credential reference of the server {string} now is {string}",
  async function (this: GatewayWorld, valueName: string, reference: string) {
    // As if it had been configured before the provider changed: the API resolves a new reference first.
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
