import type { TestEnvironment } from "./interfaces/TestEnvironment.ts";

/**
 * Stops the gateway first (so it can still reach its dependencies while
 * shutting down), then the real and the fake platform, the fake secret provider, the stub container and the containers.
 */
export async function stopEnvironment(environment: TestEnvironment): Promise<void> {
  await Promise.all([environment.service.stop(), environment.platform.service.stop()]);
  await Promise.all([
    environment.platform.stack.stop(),
    environment.fakePlatform.stop(),
    environment.secretProvider.stop(),
    environment.stubs.stop(),
    ...environment.containers.map((container) => container.stop()),
  ]);
  await environment.network.stop();
}
