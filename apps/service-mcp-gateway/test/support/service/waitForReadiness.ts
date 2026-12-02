import { sendHttpRequest, waitUntil } from "@funduslabs/testing";

/** How long the gateway may take to reach its dependencies after start. */
const READINESS_TIMEOUT_MS = 60_000;

/**
 * Waits until `/health/ready` of the gateway on the port answers `200`,
 * so the first scenario does not race the connections to PostgreSQL and
 * Valkey. Not recorded for the coverage gate: it is setup, not a scenario.
 */
export async function waitForReadiness(port: number): Promise<void> {
  await waitUntil(
    async () => {
      const response = await sendHttpRequest({
        port,
        host: "127.0.0.1",
        method: "GET",
        path: "/health/ready",
      });
      return response.status === 200 ? true : undefined;
    },
    { timeoutMs: READINESS_TIMEOUT_MS, description: "the gateway to be ready", intervalMs: 250 },
  );
}
