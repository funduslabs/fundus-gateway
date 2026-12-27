import { When } from "@cucumber/cucumber";
import { requireLastExchange, waitUntil } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { callThroughProxy } from "../../support/http/callThroughProxy.ts";

/** How long a definition check may take to reach an approval request. */
const CHECK_TIMEOUT_MS = 10_000;

When(
  "{string} waits until the approval {string} is {string}",
  { timeout: CHECK_TIMEOUT_MS + 5_000 },
  async function (this: GatewayWorld, name: string, approval: string, status: string) {
    const path = `/v1/approvals/${approval}`;
    await waitUntil(
      async () => {
        await callThroughProxy(this, { name, method: "GET", path });
        const { response } = requireLastExchange(this);
        const { data } = response.json as { data?: { attributes?: { status?: string } } };
        return data?.attributes?.status === status ? true : undefined;
      },
      { timeoutMs: CHECK_TIMEOUT_MS, description: `the approval ${approval} to be ${status}` },
    );
  },
);
