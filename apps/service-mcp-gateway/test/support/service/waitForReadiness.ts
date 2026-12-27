import { sendHttpRequest, waitUntil } from "@fundusstack/testing-sdk/steps";

/** How long the gateway may take to reach its dependencies after start. */
const READINESS_TIMEOUT_MS = 60_000;

/**
 * Waits until `/api/mcp-gateway/v1/health/ready` of the gateway on the port answers `200`,
 * so the first scenario does not race the connections to PostgreSQL and
 * Valkey; with `except`, until every other check passes, for a gateway
 * that is cut off from that dependency on purpose. Not recorded
 * (`recordApiCall`): it is setup, not a scenario.
 */
export async function waitForReadiness(port: number, except?: string): Promise<void> {
  await waitUntil(
    async () => {
      const response = await sendHttpRequest({
        port,
        host: "127.0.0.1",
        method: "GET",
        path: "/api/mcp-gateway/v1/health/ready",
      });
      if (response.status === 200) return true;
      if (except === undefined) return undefined;
      // A failing check is in the error document's `meta.checks`.
      const checks =
        (response.json as { meta?: { checks?: Record<string, { status: string }[]> } }).meta?.checks ?? {};
      const failing = Object.entries(checks).filter(([, [check]]) => check?.status !== "pass");
      return failing.every(([name]) => name === except) ? true : undefined;
    },
    { timeoutMs: READINESS_TIMEOUT_MS, description: "the gateway to be ready", intervalMs: 250 },
  );
}
