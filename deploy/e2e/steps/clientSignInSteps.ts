import { Given, Then, When } from "@cucumber/cucumber";
import { deepStrictEqual, ok, strictEqual } from "node:assert/strict";
import { callApi } from "../support/callApi.ts";
import { CookieJar } from "../support/CookieJar.ts";
import type { AuthorizationServerMetadata, E2eWorld } from "../support/E2eWorld.ts";
import { environment } from "../support/environment.ts";
import { expectStatus } from "../support/expectStatus.ts";
import { installation } from "../support/installation.ts";
import type { OAuthClient } from "../support/interfaces/OAuthClient.ts";
import { pkce } from "../support/pkce.ts";
import { sendMcpRequest } from "../support/sendMcpRequest.ts";
import { sendRequest } from "../support/sendRequest.ts";
import { signIn } from "../support/signIn.ts";

/** The challenge of a `401` at a protected resource (RFC 9728 §5.1). */
const CHALLENGE = /^Bearer resource_metadata="([^"]+)"$/u;

function requireValue<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`${what} is not known yet in this scenario.`);
  return value;
}

function requireClient(world: E2eWorld, name: string): OAuthClient {
  return requireValue(world.clients.get(name), `The client ${name}`);
}

/** The resource metadata URL of a `401` challenge. */
function challengedMetadataOf(header: string | undefined): string {
  const url = CHALLENGE.exec(header ?? "")?.[1];
  if (url === undefined) throw new Error(`No resource metadata challenge: ${header}`);
  return url;
}

/** Discovers the authorization server from the MCP URL, as a client does on its first `401`. */
async function discover(world: E2eWorld): Promise<AuthorizationServerMetadata> {
  if (world.metadata !== undefined) return world.metadata;
  const mcpUrl = requireValue(world.mcpUrl, "The MCP URL");
  const challenge = await sendMcpRequest(mcpUrl, "tools/list");
  const resource = expectStatus<{ authorization_servers: string[] }>(
    await sendRequest({ url: challengedMetadataOf(challenge.headers["www-authenticate"]) }),
    200,
    "The resource metadata",
  );
  const [issuer = ""] = resource.authorization_servers;
  world.metadata = expectStatus<AuthorizationServerMetadata>(
    await sendRequest({ url: new URL("/.well-known/oauth-authorization-server", issuer).href }),
    200,
    "The authorization server's metadata",
  );
  return world.metadata;
}

/** Registers a public client with a loopback redirect URI, as desktop MCP clients do (RFC 7591, RFC 8252). */
async function register(world: E2eWorld, name: string): Promise<void> {
  const metadata = await discover(world);
  const redirectUri = "http://127.0.0.1:33418/callback";
  const registered = expectStatus<{ client_id: string; client_secret?: string }>(
    await sendRequest({
      method: "POST",
      url: requireValue(metadata.registration_endpoint, "The registration endpoint"),
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        client_name: name,
        redirect_uris: [redirectUri],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      }),
    }),
    201,
    `The registration of ${name}`,
  );
  strictEqual(registered.client_secret, undefined, "A public client gets no secret.");
  world.clients.set(name, { clientId: registered.client_id, redirectUri });
}

/** Sends `browser` to the authorization endpoint for the MCP URL on behalf of `name`, with PKCE. */
async function authorize(world: E2eWorld, name: string, browser: CookieJar): Promise<void> {
  const metadata = await discover(world);
  const client = requireClient(world, name);
  const { verifier, challenge } = pkce();
  client.verifier = verifier;
  client.state = `state-${name}-${Date.now()}`;
  const url = new URL(metadata.authorization_endpoint);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state: client.state,
    resource: requireValue(world.mcpUrl, "The MCP URL"),
  }).toString();
  world.requester = name;
  world.browser = browser;
  await follow(world, url.href);
}

/** Opens `url` in the scenario's browser, which must be sent on. */
async function follow(world: E2eWorld, url: string): Promise<void> {
  const response = await sendRequest({ url, jar: requireValue(world.browser, "The browser") });
  const location = response.headers["location"];
  if (response.status !== 302 && response.status !== 303) {
    throw new Error(
      `${url} answered ${response.status} instead of a redirect: ${response.text.slice(0, 500)}`,
    );
  }
  world.redirect = new URL(requireValue(location, "The redirect's location"), url);
}

/** Approves the consent the browser was sent to; the browser goes on to the client. */
async function approve(world: E2eWorld): Promise<void> {
  const decided = expectStatus<{ meta: { redirectUri: string } }>(
    await callApi({
      method: "POST",
      path: `/api/platform/v1/auth/authorizations/${requireValue(world.authorizationId, "The consent")}/decision`,
      jar: requireValue(world.browser, "The browser"),
      body: { data: { type: "authorization-decisions", attributes: { approved: true } } },
    }),
    200,
    "The decision",
  );
  world.redirect = new URL(decided.meta.redirectUri);
}

/** Takes the code of the redirect to `name`'s callback, checking `state` and `iss` (RFC 9207). */
function receiveCode(world: E2eWorld, name: string): void {
  const client = requireClient(world, name);
  const redirect = requireValue(world.redirect, "The redirect");
  strictEqual(`${redirect.origin}${redirect.pathname}`, client.redirectUri);
  strictEqual(redirect.searchParams.get("error"), null, `The authorization failed: ${redirect.href}`);
  strictEqual(redirect.searchParams.get("state"), client.state);
  strictEqual(redirect.searchParams.get("iss"), requireValue(world.metadata, "The metadata").issuer);
  client.code = requireValue(redirect.searchParams.get("code") ?? undefined, "The code");
}

/** Exchanges `name`'s code for tokens with its PKCE verifier, for the MCP URL (RFC 8707). */
async function exchange(world: E2eWorld, name: string): Promise<void> {
  const client = requireClient(world, name);
  const tokens = expectStatus<{ access_token: string; refresh_token?: string; token_type: string }>(
    await sendRequest({
      method: "POST",
      url: requireValue(world.metadata, "The metadata").token_endpoint,
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: client.clientId,
        code: requireValue(client.code, "The code"),
        redirect_uri: client.redirectUri,
        code_verifier: requireValue(client.verifier, "The verifier"),
        resource: requireValue(world.mcpUrl, "The MCP URL"),
      }).toString(),
    }),
    200,
    `The token exchange of ${name}`,
  );
  strictEqual(tokens.token_type.toLowerCase(), "bearer");
  client.accessToken = tokens.access_token;
  if (tokens.refresh_token !== undefined) client.refreshToken = tokens.refresh_token;
}

/** Checks the redirect is to the consent screen and that the consent is for `product`. */
async function expectConsent(world: E2eWorld, product: string): Promise<void> {
  const redirect = requireValue(world.redirect, "The redirect");
  strictEqual(`${redirect.origin}${redirect.pathname}`, `${environment.baseUrl}/consent`, redirect.href);
  world.authorizationId = requireValue(
    redirect.searchParams.get("authorization") ?? undefined,
    "The consent's id",
  );
  const consent = expectStatus<{ data: { attributes: { product?: string } } }>(
    await callApi({
      path: `/api/platform/v1/auth/authorizations/${world.authorizationId}`,
      jar: requireValue(world.browser, "The browser"),
    }),
    200,
    "The consent",
  );
  strictEqual(consent.data.attributes.product, product);
}

Given(
  "the person reads the client setup of the virtual server {string} in the console",
  async function (this: E2eWorld, slug: string) {
    const { consoleSession, virtualServerId } = installation.get();
    const setup = expectStatus<{ data: { attributes: { slug: string; mcpUrl: string } } }>(
      await callApi({
        path: `/api/mcp-gateway/v1/catalog/virtual-servers/${virtualServerId}/client-setup`,
        jar: consoleSession,
      }),
      200,
      "The client setup",
    );
    strictEqual(setup.data.attributes.slug, slug);
    strictEqual(setup.data.attributes.mcpUrl, `${environment.baseUrl}/api/mcp-gateway/mcp/${slug}`);
    this.mcpUrl = setup.data.attributes.mcpUrl;
  },
);

When("{string} calls the MCP URL without a token", async function (this: E2eWorld, _name: string) {
  this.lastResponse = await sendMcpRequest(requireValue(this.mcpUrl, "The MCP URL"), "tools/list");
});

Then(
  "the answer is 401 with a challenge naming the resource metadata of the MCP URL",
  function (this: E2eWorld) {
    const response = requireValue(this.lastResponse, "The answer");
    strictEqual(response.status, 401);
    const mcpUrl = new URL(requireValue(this.mcpUrl, "The MCP URL"));
    this.resourceMetadataUrl = challengedMetadataOf(response.headers["www-authenticate"]);
    strictEqual(
      this.resourceMetadataUrl,
      `${mcpUrl.origin}/.well-known/oauth-protected-resource${mcpUrl.pathname}`,
    );
  },
);

When("{string} reads the resource metadata", async function (this: E2eWorld, _name: string) {
  this.lastResponse = await sendRequest({ url: requireValue(this.resourceMetadataUrl, "The metadata URL") });
});

Then(
  "the protected resource is the MCP URL, with the platform as its authorization server",
  function (this: E2eWorld) {
    const metadata = expectStatus<{ resource: string; authorization_servers: string[] }>(
      requireValue(this.lastResponse, "The answer"),
      200,
      "The resource metadata",
    );
    strictEqual(metadata.resource, this.mcpUrl);
    deepStrictEqual(metadata.authorization_servers, [`${environment.baseUrl}/`]);
    this.authorizationServer = metadata.authorization_servers[0];
  },
);

When("{string} reads the authorization server's metadata", async function (this: E2eWorld, _name: string) {
  const issuer = requireValue(this.authorizationServer, "The authorization server");
  this.lastResponse = await sendRequest({
    url: new URL("/.well-known/oauth-authorization-server", issuer).href,
  });
});

Then(
  "the authorization server offers registration, the code flow and PKCE with S256",
  function (this: E2eWorld) {
    const metadata = expectStatus<AuthorizationServerMetadata>(
      requireValue(this.lastResponse, "The answer"),
      200,
      "The authorization server's metadata",
    );
    strictEqual(metadata.issuer, this.authorizationServer);
    ok(metadata.registration_endpoint, "No registration endpoint.");
    ok(metadata.response_types_supported?.includes("code"), "No code flow.");
    ok(metadata.code_challenge_methods_supported?.includes("S256"), "No PKCE with S256.");
    this.metadata = metadata;
  },
);

When("{string} registers itself", async function (this: E2eWorld, name: string) {
  await register(this, name);
});

When(
  "{string} sends a new browser to authorize access to the MCP URL",
  async function (this: E2eWorld, name: string) {
    await authorize(this, name, new CookieJar());
  },
);

When(
  "{string} sends the console session to authorize access to the MCP URL",
  async function (this: E2eWorld, name: string) {
    await authorize(this, name, installation.get().consoleSession);
  },
);

Then("the browser is sent to sign in", function (this: E2eWorld) {
  const redirect = requireValue(this.redirect, "The redirect");
  strictEqual(`${redirect.origin}${redirect.pathname}`, `${environment.baseUrl}/sign-in`, redirect.href);
  ok(
    redirect.searchParams.get("returnTo")?.startsWith("/api/platform/v1/auth/oauth/authorize?"),
    redirect.href,
  );
});

When("the person signs in with the code from the mail", async function (this: E2eWorld) {
  const redirect = requireValue(this.redirect, "The redirect");
  await signIn(requireValue(this.browser, "The browser"), environment.ownerEmail);
  // The sign-in screen sends the browser back to where it came from.
  await follow(
    this,
    new URL(requireValue(redirect.searchParams.get("returnTo") ?? undefined, "returnTo"), redirect).href,
  );
});

Then(
  "the browser is sent to the consent screen for the product {string}",
  async function (this: E2eWorld, product: string) {
    await expectConsent(this, product);
  },
);

When("the person approves the access", async function (this: E2eWorld) {
  await approve(this);
});

Then("{string} receives a code for its request", function (this: E2eWorld, name: string) {
  receiveCode(this, name);
});

When("{string} exchanges the code for a token", async function (this: E2eWorld, name: string) {
  await exchange(this, name);
});

Then("{string} holds an access token and a refresh token", function (this: E2eWorld, name: string) {
  const client = requireClient(this, name);
  ok(client.accessToken, "No access token.");
  ok(client.refreshToken, "No refresh token.");
});

Then("the platform's own API refuses the token of {string}", async function (this: E2eWorld, name: string) {
  // The token is bound to the MCP Gateway (ADR G-0012 §7.6), not to the platform.
  const response = await callApi({
    path: "/api/platform/v1/organization",
    bearerToken: requireValue(requireClient(this, name).accessToken, "The access token"),
  });
  strictEqual(response.status, 401, response.text);
});

/** The names of the tools `name` lists at the MCP URL with its access token. */
async function listTools(world: E2eWorld, name: string): Promise<string[]> {
  const response = await sendMcpRequest(
    requireValue(world.mcpUrl, "The MCP URL"),
    "tools/list",
    requireValue(requireClient(world, name).accessToken, "The access token"),
  );
  const body = expectStatus<{ result?: { tools: { name: string }[] } }>(response, 200, "tools/list");
  ok(body.result, `tools/list failed: ${response.text}`);
  return body.result.tools.map((tool) => tool.name);
}

Then(
  "{string} lists the tools of the virtual server at the MCP URL",
  async function (this: E2eWorld, name: string) {
    // The platform proxy took the token and the gateway answered for the person.
    ok(Array.isArray(await listTools(this, name)));
  },
);

Then(
  "{string} lists the tools {string} at the MCP URL",
  async function (this: E2eWorld, name: string, expected: string) {
    deepStrictEqual(
      await listTools(this, name),
      expected.split(",").map((tool) => tool.trim()),
    );
  },
);

Given(
  "the owner granted the tools of the server {string} to themself",
  async function (this: E2eWorld, _server: string) {
    const { consoleSession, ownerId, serverId } = installation.get();
    const grant = expectStatus<{ data: { readonly id: string } }>(
      await callApi({
        method: "POST",
        path: "/api/mcp-gateway/v1/permissions",
        jar: consoleSession,
        body: {
          data: {
            type: "permissions",
            attributes: { access: "tools", subject: { type: "user", id: ownerId } },
            relationships: { server: { data: { type: "servers", id: serverId } } },
          },
        },
      }),
      201,
      "Granting the tools",
    );
    // Revoked after the scenario (accessSteps.ts), so later scenarios see no grant.
    this.grantIds = [...(this.grantIds ?? []), grant.data.id];
  },
);

Given("{string} signed the person in", async function (this: E2eWorld, name: string) {
  await register(this, name);
  await authorize(this, name, installation.get().consoleSession);
  await expectConsent(this, "mcp-gateway");
  await approve(this);
  receiveCode(this, name);
  await exchange(this, name);
});

When(
  "the person revokes the application of {string} in the platform",
  async function (this: E2eWorld, name: string) {
    const { consoleSession, ownerId } = installation.get();
    expectStatus(
      await callApi({
        method: "DELETE",
        path: `/api/platform/v1/organization/users/${ownerId}/applications/${requireClient(this, name).clientId}`,
        jar: consoleSession,
      }),
      204,
      "Revoking the application",
    );
  },
);

Then(
  "the MCP URL refuses the token of {string} with a new challenge",
  async function (this: E2eWorld, name: string) {
    const response = await sendMcpRequest(
      requireValue(this.mcpUrl, "The MCP URL"),
      "tools/list",
      requireValue(requireClient(this, name).accessToken, "The access token"),
    );
    strictEqual(response.status, 401, response.text);
    strictEqual(challengedMetadataOf(response.headers["www-authenticate"]), this.resourceMetadataUrlOf());
  },
);

Then("the platform refuses the refresh token of {string}", async function (this: E2eWorld, name: string) {
  const client = requireClient(this, name);
  const response = await sendRequest({
    method: "POST",
    url: requireValue(this.metadata, "The metadata").token_endpoint,
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: client.clientId,
      refresh_token: requireValue(client.refreshToken, "The refresh token"),
    }).toString(),
  });
  const body = expectStatus<{ error: string }>(response, 400, "The refresh");
  strictEqual(body.error, "invalid_grant");
});
