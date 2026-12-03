import { findFreePort, type ServiceProcess } from "@funduslabs/testing";
import type { TestEnvironment } from "../interfaces/TestEnvironment.ts";
import { startGateway } from "../service/startGateway.ts";
import { waitForReadiness } from "../service/waitForReadiness.ts";
import { writeTestConfig } from "../service/writeTestConfig.ts";
import { providerSecretsOf } from "./providerSecretsOf.ts";
import { testVaultSecrets } from "./testVaultSecrets.ts";

/** The providers a gateway can be cut off from. */
export const providerNames = ["Vault", "Azure Key Vault"] as const;

/** The gateway with both providers this Cucumber process shares, started on first use. */
let shared: Promise<ServiceProcess> | undefined;

/**
 * Starts a gateway with the Vault and Azure Key Vault providers (one of
 * them at an address nothing listens on, when named) and waits until it
 * is ready but for that provider. The upstream timeout is 10 s, so a call
 * outlives a lease's first lifetime. Its definition checks share the
 * run's database and interval with the shared gateway's.
 */
async function startProviderGateway(
  environment: TestEnvironment,
  name: string,
  unreachable?: (typeof providerNames)[number],
): Promise<ServiceProcess> {
  const closed = `http://127.0.0.1:${await findFreePort()}`;
  const configFile = writeTestConfig({
    postgres: environment.postgres,
    valkey: environment.valkey,
    journal: environment.journal,
    fakePlatform: environment.fakePlatform,
    directory: environment.runDirectory,
    name,
    upstream: { timeout: "10s", maxTimeout: "10s" },
    secrets: providerSecretsOf(environment, {
      ...(unreachable === "Vault" ? { vault: { address: closed } } : {}),
      ...(unreachable === "Azure Key Vault"
        ? { azureKeyVault: { vaults: { [testVaultSecrets.azureVault]: { url: closed, tenants: "*" } } } }
        : {}),
    }),
  });
  const gateway = await startGateway({
    port: await findFreePort(),
    configFile,
    runDirectory: environment.runDirectory,
    v8CoverageDirectory: environment.v8CoverageDirectory,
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
export function sharedProviderGateway(environment: TestEnvironment): Promise<ServiceProcess> {
  shared ??= startProviderGateway(environment, "providers");
  return shared;
}

/** A gateway of its own for a scenario that cuts it off from a provider; the scenario stops it. */
export function isolatedProviderGateway(
  environment: TestEnvironment,
  name: string,
  unreachable: (typeof providerNames)[number],
): Promise<ServiceProcess> {
  return startProviderGateway(environment, name, unreachable);
}

/** Stops the shared gateway, if one was started. */
export async function stopSharedProviderGateway(): Promise<void> {
  const gateway = await shared?.catch(() => undefined);
  shared = undefined;
  await gateway?.stop();
}
