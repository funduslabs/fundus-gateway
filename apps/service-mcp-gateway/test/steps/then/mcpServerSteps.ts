import { strictEqual } from "node:assert/strict";
import { Then, When } from "@cucumber/cucumber";
import { waitUntil } from "@funduslabs/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";

Then(
  "the MCP server {string} received {int} request(s)",
  function (this: GatewayWorld, name: string, count: number) {
    const { requests } = requireMcpServer(this, name);
    strictEqual(requests.length, count, `The MCP server ${name} received ${requests.length} requests.`);
  },
);

When("the MCP server {string} has received a request", async function (this: GatewayWorld, name: string) {
  const server = requireMcpServer(this, name);
  await waitUntil(() => (server.requests.length > 0 ? true : undefined), {
    timeoutMs: 10_000,
    description: `a request to the MCP server ${name}`,
  });
});
