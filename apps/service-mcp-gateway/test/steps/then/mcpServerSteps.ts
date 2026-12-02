import { strictEqual } from "node:assert/strict";
import { Then } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";

Then(
  "the MCP server {string} received {int} request(s)",
  function (this: GatewayWorld, name: string, count: number) {
    const { requests } = requireMcpServer(this, name);
    strictEqual(requests.length, count, `The MCP server ${name} received ${requests.length} requests.`);
  },
);
