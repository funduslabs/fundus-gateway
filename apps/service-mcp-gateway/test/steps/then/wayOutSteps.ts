import { ok } from "node:assert/strict";
import { Then } from "@cucumber/cucumber";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

Then(
  "the MCP server {string} was called only through the way out, for {string}",
  async function (this: GatewayWorld, name: string, organization: string) {
    const server = requireMcpServer(this, name);
    const received = (await server.requests()).length;
    await expectOnlyThroughWayOut(this, new URL(server.url).origin, organization, received);
  },
);

Then(
  "the OAuth authorization server {string} was called only through the way out, for {string}",
  async function (this: GatewayWorld, name: string, organization: string) {
    const server = this.authorizationServers.get(name);
    if (server === undefined) throw new Error(`No OAuth authorization server "${name}" in this scenario.`);
    await expectOnlyThroughWayOut(this, new URL(server.issuer).origin, organization, 1);
  },
);

/**
 * Fails unless the stub way out passed on at least `atLeast` calls to
 * `origin`, each with a JWT for the tenant of `organization`. The stub
 * servers listen only inside their container, so a call that did not go
 * through the way out never arrived.
 */
async function expectOnlyThroughWayOut(
  world: GatewayWorld,
  origin: string,
  organization: string,
  atLeast: number,
): Promise<void> {
  const { tenantId } = requireOrganization(world, organization);
  const calls = (await world.environment.stubs.wayOutCalls()).filter(
    (call) => call.refused === undefined && URL.parse(call.url)?.origin === origin,
  );
  ok(calls.length >= Math.max(atLeast, 1), `The way out passed on ${calls.length} calls to ${origin}.`);
  const others = calls.filter((call) => call.tenantId !== tenantId);
  ok(others.length === 0, `The way out passed on ${others.length} calls to ${origin} for another tenant.`);
}
