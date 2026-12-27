import { deepStrictEqual, match, ok, strictEqual } from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { Then } from "@cucumber/cucumber";
import { waitUntil } from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { deletePlatformSecret, readPlatformSecretBindings } from "../../support/platform/platformSecrets.ts";
import type { StubRequest } from "../../support/stubs/servers/interfaces/StubRequest.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";
import { requireRealOrganization } from "../../support/requireRealOrganization.ts";

/** The objects of the gateway that use a secret, each once per binding. */
async function usersOf(world: GatewayWorld, organization: string, reference: string): Promise<string[]> {
  const bindings = await readPlatformSecretBindings(requireRealOrganization(world, organization), reference);
  return bindings.map((binding) => {
    strictEqual(binding.relationships.consumer.data.id, "mcp-gateway");
    return binding.attributes.object ?? "";
  });
}

Then(
  "the platform secret {string} of {string} is used by the server {string} alone",
  async function (this: GatewayWorld, reference: string, organization: string, valueName: string) {
    deepStrictEqual(await usersOf(this, organization, reference), [
      `mcp_gateway/server:${this.values.get(valueName) ?? ""}`,
    ]);
  },
);

Then(
  "the platform secret {string} of {string} is used by nothing",
  async function (this: GatewayWorld, reference: string, organization: string) {
    deepStrictEqual(await usersOf(this, organization, reference), []);
  },
);

Then(
  "the platform refuses to delete the secret {string} of {string}, which the server {string} uses",
  async function (this: GatewayWorld, reference: string, organization: string, valueName: string) {
    const answer = await deletePlatformSecret(requireRealOrganization(this, organization), reference);
    strictEqual(answer.status, 409, answer.text);
    match(answer.text, /secret_in_use/u);
    match(answer.text, new RegExp(`mcp_gateway/server:${this.values.get(valueName) ?? ""}`, "u"));
  },
);

Then(
  "every definition check of the MCP server {string} sends {string} within {int} seconds and for {int} seconds more",
  { timeout: 40_000 },
  async function (this: GatewayWorld, name: string, authorization: string, within: number, more: number) {
    const server = requireMcpServer(this, name);
    const isNew = (request: StubRequest) => request.headers["authorization"] === authorization;
    await waitUntil(async () => ((await server.requests()).some(isNew) ? true : undefined), {
      timeoutMs: within * 1000,
      description: `a request to the MCP server ${name} with the new credential`,
    });
    // Checks of another replica that began before it heard of the change end first.
    await delay(1000);
    const before = (await server.requests()).length;
    await delay(more * 1000);
    const later = (await server.requests()).slice(before);
    ok(later.length > 0, `The MCP server ${name} received no further request.`);
    const old = later.filter((request) => !isNew(request));
    strictEqual(old.length, 0, `${old.length} of ${later.length} requests carried another credential.`);
  },
);
