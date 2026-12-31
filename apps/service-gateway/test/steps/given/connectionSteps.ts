import { strictEqual } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Given, Then, When } from "@cucumber/cucumber";
import { interpolate, readJsonPointer, requireLastExchange } from "@fundusstack/testing-sdk/steps";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import type { AuthorizationServerStub } from "../../support/interfaces/AuthorizationServerStub.ts";
import type { StubContainer } from "../../support/interfaces/StubContainer.ts";
import { callThroughProxy } from "../../support/http/callThroughProxy.ts";
import { gatewayAddressOf } from "../../support/gatewayAddressOf.ts";
import { requirePrincipal } from "../../support/requirePrincipal.ts";
import { requireMcpServer } from "../../support/requireMcpServer.ts";
import { startMcpServer } from "../../support/startMcpServer.ts";
import { stubToolsOf } from "../../support/stubToolsOf.ts";

/** The stub authorization server of the scenario by name. */
function requireAuthorizationServer(world: GatewayWorld, name: string): AuthorizationServerStub {
  const server = world.authorizationServers.get(name);
  if (server === undefined) throw new Error(`No OAuth authorization server "${name}" runs.`);
  return server;
}

/** Starts a stub authorization server in the stub container and remembers its issuer as `{<name>Issuer}`. */
async function startAuthorizationServer(
  world: GatewayWorld,
  name: string,
  input: Parameters<StubContainer["startAuthorizationServer"]>[0] = {},
): Promise<void> {
  if (world.authorizationServers.has(name))
    throw new Error(`The authorization server "${name}" runs already.`);
  const server = await world.environment.stubs.startAuthorizationServer(input);
  world.authorizationServers.set(name, server);
  world.values.set(`${name}Issuer`, server.issuer);
}

/**
 * The person authorizes at the target with the authorization URL of the
 * last response, sent from the stub container: the stub consents for them at once, and their browser
 * follows its redirect to the gateway's callback through the platform.
 * The callback's path is remembered as `{callbackPath}`.
 */
async function authorize(
  world: GatewayWorld,
  principal: string,
  complete = true,
  remembered?: string,
): Promise<void> {
  const url =
    remembered === undefined
      ? readJsonPointer(requireLastExchange(world).response.json, "/data/attributes/authorizationUrl")
      : world.values.get(remembered);
  if (typeof url !== "string") throw new Error("There is no authorization URL to open.");
  const answer = await world.environment.stubs.get(url, { "x-stub-subject": principal });
  const location = answer.location ?? "";
  const prefix = gatewayAddressOf(world, requirePrincipal(world, principal).tenantId);
  if (!location.startsWith(`${prefix}/`)) {
    throw new Error(`The target redirected to ${location}, not to the gateway at ${prefix}.`);
  }
  const path = location.slice(prefix.length);
  world.values.set("callbackPath", path);
  if (complete) await callThroughProxy(world, { name: principal, method: "GET", path });
}

Given("an OAuth authorization server {string}", async function (this: GatewayWorld, name: string) {
  await startAuthorizationServer(this, name);
});

Given(
  "an OAuth authorization server {string} without client registration",
  async function (this: GatewayWorld, name: string) {
    await startAuthorizationServer(this, name, { registration: false });
  },
);

Given(
  "an OAuth authorization server {string} whose access tokens live {int} seconds",
  async function (this: GatewayWorld, name: string, seconds: number) {
    await startAuthorizationServer(this, name, { accessTokenLifetime: seconds });
  },
);

Given(
  "an MCP server {string} that accepts the tokens of {string} and has the tools {string}",
  async function (this: GatewayWorld, name: string, authorizationServer: string, tools: string) {
    await startMcpServer(this, name, {
      tools: stubToolsOf(tools),
      authorizationServer: requireAuthorizationServer(this, authorizationServer),
    });
  },
);

Given(
  /^an MCP server "([^"]*)" that accepts the tokens of "([^"]*)", offers its metadata only at the (well-known path|address in its challenge) and has the tools "([^"]*)"$/u,
  async function (
    this: GatewayWorld,
    name: string,
    authorizationServer: string,
    place: string,
    tools: string,
  ) {
    await startMcpServer(this, name, {
      tools: stubToolsOf(tools),
      authorizationServer: requireAuthorizationServer(this, authorizationServer),
      metadataAt: place === "well-known path" ? "well-known" : "challenge",
    });
  },
);

Given(
  "an MCP server {string} that accepts the tokens of {string} and answers its tool list after {int} ms with the tools {string}",
  async function (
    this: GatewayWorld,
    name: string,
    authorizationServer: string,
    delayMs: number,
    tools: string,
  ) {
    await startMcpServer(this, name, {
      tools: stubToolsOf(tools),
      authorizationServer: requireAuthorizationServer(this, authorizationServer),
      listDelayMs: delayMs,
    });
  },
);

Given(
  "an MCP server {string} that accepts the tokens of {string} and refuses to list its tools with the error {int}",
  async function (this: GatewayWorld, name: string, authorizationServer: string, code: number) {
    await startMcpServer(this, name, {
      authorizationServer: requireAuthorizationServer(this, authorizationServer),
      listError: { code, message: "Refused." },
    });
  },
);

Given(
  "the OAuth authorization server {string} knows the client {string} with the secret {string} for the server {string}",
  async function (this: GatewayWorld, name: string, clientId: string, secret: string, server: string) {
    const serverId = this.values.get(server) ?? "";
    await requireAuthorizationServer(this, name).addClient({
      clientId,
      clientSecret: secret,
      redirectUris: [`${gatewayAddressOf(this)}/v1/connection-authorizations/callback/${serverId}`],
    });
  },
);

Given(
  "the OAuth authorization server {string} declines every authorization",
  async function (this: GatewayWorld, name: string) {
    await requireAuthorizationServer(this, name).setDecision("deny");
  },
);

Given(
  "the OAuth authorization server {string} expired every access token",
  async function (this: GatewayWorld, name: string) {
    await requireAuthorizationServer(this, name).expireAccessTokens();
  },
);

Given(
  "the OAuth authorization server {string} ended every grant",
  async function (this: GatewayWorld, name: string) {
    await requireAuthorizationServer(this, name).endGrants();
  },
);

Given(
  "the OAuth authorization server {string} ended every grant of {string}",
  async function (this: GatewayWorld, name: string, principal: string) {
    await requireAuthorizationServer(this, name).endGrants(principal);
  },
);

Given("the OAuth authorization server {string} is down", async function (this: GatewayWorld, name: string) {
  await requireAuthorizationServer(this, name).close();
});

When("{string} authorizes at the target system", async function (this: GatewayWorld, principal: string) {
  await authorize(this, principal);
});

When(
  "{string} authorizes at the target system with the authorization URL {string}",
  async function (this: GatewayWorld, principal: string, name: string) {
    await authorize(this, principal, true, name);
  },
);

When(
  "{string} authorizes at the target system without returning to the gateway",
  async function (this: GatewayWorld, principal: string) {
    await authorize(this, principal, false);
  },
);

Given(
  "{string} connected their account to the server {string}",
  async function (this: GatewayWorld, principal: string, server: string) {
    await callThroughProxy(this, {
      name: principal,
      method: "POST",
      path: "/v1/connection-authorizations",
      body: JSON.stringify({
        data: { type: "connection-authorizations", attributes: { serverId: this.values.get(server) ?? "" } },
      }),
    });
    const started = requireLastExchange(this).response;
    strictEqual(
      started.status,
      201,
      `Starting the authorization answered ${started.status}: ${started.text}`,
    );
    await authorize(this, principal);
    const { response } = requireLastExchange(this);
    strictEqual(response.status, 303, `The callback answered ${response.status}: ${response.text}`);
    strictEqual(
      response.headers["location"],
      `/gateway/connections?connected=${this.values.get(server) ?? ""}`,
      "The callback did not report the connection.",
    );
  },
);

Then(
  "the last {word} request of the MCP server {string} carried an access token of {string} from {string}",
  async function (
    this: GatewayWorld,
    method: string,
    name: string,
    principal: string,
    authorizationServer: string,
  ) {
    const authorization = (await requireMcpServer(this, name).requests())
      .filter((request) => request.body["method"] === method)
      .at(-1)?.headers["authorization"];
    const token = typeof authorization === "string" ? /^Bearer (.+)$/u.exec(authorization)?.[1] : undefined;
    strictEqual(
      token === undefined
        ? undefined
        : await requireAuthorizationServer(this, authorizationServer).subjectOf(token),
      principal,
      `The last ${method} request to ${name} carried no access token of ${principal}.`,
    );
  },
);

Then(
  "the OAuth authorization server {string} received {int} token request(s) with the grant {string}",
  async function (this: GatewayWorld, name: string, count: number, grantType: string) {
    const requests = (await requireAuthorizationServer(this, name).tokenRequests()).filter(
      (request) => request.grantType === grantType,
    );
    strictEqual(requests.length, count, `${name} received ${requests.length} ${grantType} requests.`);
  },
);

Then(
  "the OAuth authorization server {string} revoked a grant of {string}",
  async function (this: GatewayWorld, name: string, principal: string) {
    const revoked = await requireAuthorizationServer(this, name).revokedSubjects();
    strictEqual(revoked.includes(principal), true, `${name} revoked no grant of ${principal}.`);
  },
);

Then(
  "the OAuth authorization server {string} revoked no grant",
  async function (this: GatewayWorld, name: string) {
    const revoked = await requireAuthorizationServer(this, name).revokedSubjects();
    strictEqual(revoked.length, 0, `${name} revoked grants of ${revoked.join(", ")}.`);
  },
);

Then(
  "the OAuth authorization server {string} registered {int} client(s)",
  async function (this: GatewayWorld, name: string, count: number) {
    const clients = await requireAuthorizationServer(this, name).registeredClients();
    strictEqual(clients.length, count, `${name} knows ${clients.length} clients.`);
  },
);

Then(
  "the OAuth authorization server {string} received a token request of the client {string} authenticated with {string}",
  async function (this: GatewayWorld, name: string, clientId: string, method: string) {
    const requests = await requireAuthorizationServer(this, name).tokenRequests();
    const found = requests.some((request) => request.clientId === clientId && request.authMethod === method);
    strictEqual(found, true, `${name} received no token request of ${clientId} with ${method}.`);
  },
);

Then(
  "the authorization URL asks for the scope {string} and the resource {string}",
  function (this: GatewayWorld, scope: string, resource: string) {
    const { response } = requireLastExchange(this);
    const url = new URL(String(readJsonPointer(response.json, "/data/attributes/authorizationUrl")));
    strictEqual(url.searchParams.get("scope"), interpolate(scope, this.values));
    strictEqual(url.searchParams.get("resource"), interpolate(resource, this.values));
    strictEqual(url.searchParams.get("code_challenge_method"), "S256");
  },
);

Then(
  "the authorization URL asks for the scope {string} and no resource",
  function (this: GatewayWorld, scope: string) {
    const { response } = requireLastExchange(this);
    const url = new URL(String(readJsonPointer(response.json, "/data/attributes/authorizationUrl")));
    strictEqual(url.searchParams.get("scope"), interpolate(scope, this.values));
    strictEqual(url.searchParams.has("resource"), false);
    strictEqual(url.searchParams.get("code_challenge_method"), "S256");
  },
);

Then(
  "no token of {string} appears in a response, the outbox, an event or the gateway's log",
  async function (this: GatewayWorld, name: string) {
    const tokens = await requireAuthorizationServer(this, name).issuedTokens();
    if (tokens.length === 0) throw new Error(`${name} issued no token.`);
    const log = readFileSync((this.target ?? this.environment.service).logFile, "utf8");
    const outbox = await useDatabase(
      this.databaseUrl,
      (sql) => sql<{ payload: string }[]>`select payload::text as payload from gateway.outbox_message`,
    );
    const places = [
      ...this.exchanges.map(({ response }) => response.text + JSON.stringify(response.headers)),
      ...outbox.map((row) => row.payload),
      ...this.fakePlatform.receivedEvents().map((event) => JSON.stringify(event)),
      log,
    ];
    for (const token of tokens) {
      if (places.some((place) => place.includes(token))) throw new Error(`A token of ${name} leaked.`);
    }
  },
);
