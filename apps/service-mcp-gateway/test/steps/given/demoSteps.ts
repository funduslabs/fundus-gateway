/**
 * @file Steps of demos: the demo mode the fake platform answers, and on the real platform the service for demos, which
 * creates a demo, fills it in the name of invented people, ends the filling and hands it over to a prospect.
 */
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { ok, strictEqual } from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import {
  type IHttpExchange,
  interpolate,
  readJsonPointer,
  requireLastExchange,
  waitUntil,
} from "@fundusstack/testing-sdk/steps";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { sendThroughProxy } from "../../support/http/callThroughProxy.ts";
import { sendMcpMessage } from "../../support/http/sendMcpMessage.ts";
import { sendOverTls } from "../../support/http/sendOverTls.ts";
import { mcpRequestOf } from "../../support/mcpRequestOf.ts";
import { createDemoService, type DemoService, inTwoWeeks } from "../../support/platform/createDemoService.ts";
import { signInToPlatform } from "../../support/platform/signInToPlatform.ts";
import { relationshipOf } from "../../support/relationshipOf.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";
import { requireRealOrganization } from "../../support/requireRealOrganization.ts";
import { hasRelationship } from "../../support/spiceDbRelationships.ts";

/** How long a held request waits before its scenario goes on: long enough for the gateway to check its credential. */
const AUTHENTICATED_AFTER_MS = 1000;

/** How long the gateway of a new demo may take until it is provisioned and in SpiceDB. */
const PROVISIONED_WITHIN_MS = 20_000;

/** The service for demos of the real platform of the run. */
function demoServiceOf(world: GatewayWorld): DemoService {
  if (!world.isRealPlatform) throw new Error("Only the real platform has demos: tag the scenario @platform.");
  return createDemoService(world.environment.platform.stack);
}

Given("the organization {string} is a demo", function (this: GatewayWorld, name: string) {
  this.fakePlatform.setDemoMode({ tenantId: requireOrganization(this, name).tenantId, mode: "active" });
});

Given(
  "the platform does not say whether the organization {string} is a demo",
  function (this: GatewayWorld, name: string) {
    this.fakePlatform.setDemoMode({ tenantId: requireOrganization(this, name).tenantId, mode: "unknown" });
  },
);

Given(
  "the service for demos created the demo {string} with the invented owner {string}",
  { timeout: PROVISIONED_WITHIN_MS + 10_000 },
  async function (this: GatewayWorld, name: string, owner: string) {
    const demo = await demoServiceOf(this).create(`d${randomBytes(6).toString("hex")}`);
    const ownerId = demo.relationships.exampleOwner?.data.id ?? "";
    const { host } = demo.attributes;
    const session = this.environment.platform.client.newSession();
    this.organizations.set(name, { tenantId: demo.id });
    this.realOrganizations.set(demo.id, { tenantId: demo.id, host, owner: session });
    this.principals.set(owner, { id: ownerId, type: "user", tenantId: demo.id, token: "" });
    this.inventedPeople.add(ownerId);
    this.values.set(name, demo.id);
    this.values.set(`${name}Origin`, `https://${host}`);
    this.values.set(owner, ownerId);
    // The platform composes the gateway's schema fragment once it read the manifest, which may still be ahead in the
    // first scenario of a run; the gateway writes its relationship again until then.
    const provisioned = relationshipOf(`mcp_gateway/gateway:${demo.id}#tenant@tenant:${demo.id}`);
    await waitUntil(
      async () => ((await hasRelationship(this.spiceDb, provisioned).catch(() => false)) ? true : undefined),
      { timeoutMs: PROVISIONED_WITHIN_MS, description: `the gateway of the demo ${name}` },
    );
  },
);

Given(
  "the service for demos ended the filling of {string}",
  async function (this: GatewayWorld, name: string) {
    await demoServiceOf(this).change(requireOrganization(this, name).tenantId, { phase: "closing" });
  },
);

When(
  "the service for demos hands {string} over to {string} as soon as it may",
  { timeout: 60_000 },
  async function (this: GatewayWorld, name: string, prospect: string) {
    const service = demoServiceOf(this);
    const { tenantId, host } = requireRealOrganization(this, name);
    const allowedAt = Date.parse((await service.read(tenantId)).attributes.handOverAllowedAt ?? "");
    // Half a second more, for the clocks of the test and of the database.
    await delay(Math.max(0, allowedAt - Date.now()) + 500);
    const email = `${prospect}-${randomBytes(6).toString("hex")}@prospect.test`;
    const owner = { email, displayName: prospect };
    await service.change(tenantId, { phase: "handed_over", expiresAt: inTwoWeeks(), owner });
    const { client, stack } = this.environment.platform;
    const session = client.newSession();
    await signInToPlatform({ session, mailpit: stack.mailpit, host, email });
    const me = await session.expect<{ data: { id: string } }>({
      host,
      method: "GET",
      path: "/api/platform/v1/auth/me",
      status: 200,
    });
    const { id } = me.data;
    this.realOrganizations.set(tenantId, { tenantId, host, owner: session });
    this.realPrincipals.set(id, {
      id,
      type: "user",
      session,
      headersOf: (requestHost, method) => session.headersOf(requestHost, method),
    });
    this.principals.set(prospect, { id, type: "user", tenantId, token: "" });
    this.values.set(prospect, id);
  },
);

/** Starts a request whose last byte waits for `release`, and lets the gateway check its credential. */
async function holdBack(
  world: GatewayWorld,
  name: string,
  send: (held: Promise<void>) => Promise<IHttpExchange>,
): Promise<void> {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const answer = send(held);
  // A failure is reported where the answer is read.
  answer.catch(() => undefined);
  world.heldRequests.set(name, { release: () => release(), answer });
  await delay(AUTHENTICATED_AFTER_MS);
}

When(
  "{string} calls {word} {string} on the gateway, holding back the end as {string}, with the header {string} {string} and:",
  async function (
    this: GatewayWorld,
    person: string,
    method: string,
    path: string,
    name: string,
    header: string,
    value: string,
    body: string,
  ) {
    const headers = { [header]: value };
    await holdBack(this, name, (held) =>
      sendThroughProxy(this, { name: person, method, path, headers, body }, held),
    );
  },
);

When(
  "{string} calls the MCP tool {string} at {string}, holding back the end as {string}",
  async function (this: GatewayWorld, person: string, tool: string, path: string, name: string) {
    await holdBack(this, name, async (held) => {
      const body = mcpRequestOf("tools/call", { name: tool, arguments: {} });
      await sendMcpMessage(this, { name: person, path, body, holdBack: held });
      return requireLastExchange(this);
    });
  },
);

When("the rest of the request {string} arrives", async function (this: GatewayWorld, name: string) {
  const held = this.heldRequests.get(name);
  ok(held !== undefined, `No request is held back as ${name}.`);
  held.release();
  const exchange = await held.answer;
  if (this.exchanges.at(-1) !== exchange) this.exchanges.push(exchange);
});

When(
  "the service for demos sends the JWT of {string} for {word} {string} to the gateway through the address {string}",
  async function (this: GatewayWorld, person: string, method: string, path: string, origin: string) {
    const { id, tenantId } = requirePrincipal(this, person);
    const { stack, service } = this.environment.platform;
    const token = await createDemoService(stack).tokenOf({ id, tenantId }, "mcp-gateway");
    const address = new URL(interpolate(origin, this.values));
    const request = {
      method,
      host: "mcp-gateway",
      path: interpolate(path, this.values),
      headers: {
        accept: "application/vnd.api+json",
        authorization: `Bearer ${token}`,
        "x-forwarded-proto": address.protocol.slice(0, -1),
        "x-forwarded-host": address.host,
      },
    };
    const tls = { client: stack.tls.gateway, servername: "mcp-gateway" };
    this.exchanges.push({ request, response: await sendOverTls({ ...request, ...tls, port: service.port }) });
  },
);

Then(
  "the authorization URL returns to the address of {string}",
  function (this: GatewayWorld, organization: string) {
    const { response } = requireLastExchange(this);
    const url = new URL(String(readJsonPointer(response.json, "/data/attributes/authorizationUrl")));
    const { host } = requireRealOrganization(this, organization);
    strictEqual(new URL(url.searchParams.get("redirect_uri") ?? "").origin, `https://${host}`);
  },
);
