import { findFreePort } from "@fundusstack/testing";
import type { GatewayContainer } from "../interfaces/GatewayContainer.ts";
import type { TestEnvironment } from "../interfaces/TestEnvironment.ts";
import { startGateway } from "../service/startGateway.ts";
import { waitForReadiness } from "../service/waitForReadiness.ts";
import { writeTestConfig } from "../service/writeTestConfig.ts";
import { providerSecretsOf } from "./providerSecretsOf.ts";
import { testVaultSecrets } from "./testVaultSecrets.ts";

/** The providers a gateway can be cut off from. */
export const providerNames = ["Vault", "Azure Key Vault"] as const;

/** The gateway with both providers this Cucumber process shares, started on first use. */
let shared: Promise<GatewayContainer> | undefined;

/**
 * Starts a gateway with the Vault and Azure Key Vault providers (one of
 * them at an address nothing listens on, when named) and waits until it
 * is ready but for that provider. The upstream timeout is 10 s, so a call
 * outlives a lease's first lifetime. It shares the run's database with the
 * shared gateway but not its secret providers, so neither may take the
 * other's definition checks: each would fail them with
 * `credential_unavailable` and push them a second back, and a scenario
 * waiting for a check could time out. Its checker runs once, at its start
 * (the first step of its scenarios, while the schedule is empty), and the
 * servers it registers are due an hour later; the listing of their
 * registration keeps their tools available that long. Its scenarios wait
 * for no check.
 */
async function startProviderGateway(
  environment: TestEnvironment,
  name: string,
  unreachable?: (typeof providerNames)[number],
): Promise<GatewayContainer> {
  const closed = `http://127.0.0.1:${await findFreePort()}`;
  const configFile = writeTestConfig({
    postgres: environment.postgres,
    valkey: environment.valkey,
    journal: environment.journal,
    fakePlatform: environment.fakePlatform,
    directory: environment.runDirectory,
    name,
    upstream: { timeout: "10s", maxTimeout: "10s" },
    // Longer than any run: the checker claims nothing after its first round, its servers fall due after it.
    definitionChecks: { interval: "1h", poll: "1d" },
    secrets: providerSecretsOf(environment, {
      ...(unreachable === "Vault" ? { vault: { address: closed } } : {}),
      ...(unreachable === "Azure Key Vault"
        ? { azureKeyVault: { vaults: { [testVaultSecrets.azureVault]: { url: closed, tenants: "*" } } } }
        : {}),
    }),
  });
  const gateway = await startGateway({
    configFile,
    runDirectory: environment.runDirectory,
    name,
  });
  await waitForReadiness(
    gateway.port,
    unreachable === undefined
      ? undefined
      : unreachable === "Vault"
        ? "vault:connection"
        : "azure-key-vault:connection",
  );
  return gateway;
}

/**
 * The gateway with both providers, one per Cucumber process: starting a
 * gateway for every scenario would load the run's other workers. It holds
 * nothing between scenarios (no cache, and the tables are emptied before
 * each scenario).
 */
export function sharedProviderGateway(environment: TestEnvironment): Promise<GatewayContainer> {
  shared ??= startProviderGateway(environment, "providers");
  return shared;
}

/** A gateway of its own for a scenario that cuts it off from a provider; the scenario stops it. */
export function isolatedProviderGateway(
  environment: TestEnvironment,
  name: string,
  unreachable: (typeof providerNames)[number],
): Promise<GatewayContainer> {
  return startProviderGateway(environment, name, unreachable);
}

/** Stops the shared gateway, if one was started. */
export async function stopSharedProviderGateway(): Promise<void> {
  const gateway = await shared?.catch(() => undefined);
  shared = undefined;
  await gateway?.stop();
}
