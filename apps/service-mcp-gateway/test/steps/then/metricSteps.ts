import { strictEqual } from "node:assert/strict";
import { Given, Then } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

/**
 * How many requests to the platform's authorisation API the gateway under
 * test timed for an MCP method so far: the count of
 * `fundus.mcp-gateway.authz.duration` in its Prometheus endpoint.
 */
async function authorisationRequestsOf(world: GatewayWorld, method: string): Promise<number> {
  const response = await fetch(world.environment.prometheusUrl);
  strictEqual(response.status, 200, "The Prometheus endpoint did not answer.");
  const label = `mcp_method_name="${method}"`;
  let count = 0;
  for (const line of (await response.text()).split("\n")) {
    // `<name>{<labels>} <value>`, optionally followed by a timestamp; the unit is not part of the name.
    if (line.startsWith("fundus_mcp_gateway_authz_duration_count{") && line.includes(label)) {
      count += Number(line.slice(line.lastIndexOf("} ") + 2).split(" ")[0]);
    }
  }
  return count;
}

Given(
  "I note the authorisation requests the gateway sent for {string}",
  async function (this: GatewayWorld, method: string) {
    this.values.set(`authz:${method}`, String(await authorisationRequestsOf(this, method)));
  },
);

Then(
  "the gateway sent {int} authorisation request(s) for {string} since",
  async function (this: GatewayWorld, expected: number, method: string) {
    const noted = this.values.get(`authz:${method}`);
    if (noted === undefined) throw new Error(`The authorisation requests for ${method} were not noted.`);
    strictEqual((await authorisationRequestsOf(this, method)) - Number(noted), expected);
  },
);
