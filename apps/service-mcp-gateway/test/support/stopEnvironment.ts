import type { TestEnvironment } from "./interfaces/TestEnvironment.ts";

/**
 * Stops the gateway first (so it can still reach its dependencies while
 * shutting down), then the fake platform, the Azure Key Vault stub, the stub container and the containers.
 */
export async function stopEnvironment(environment: TestEnvironment): Promise<void> {
  await environment.service.stop();
  await Promise.all([
    environment.fakePlatform.stop(),
    environment.azureKeyVault.close(),
    environment.stubs.stop(),
    ...environment.containers.map((container) => container.stop()),
  ]);
}
