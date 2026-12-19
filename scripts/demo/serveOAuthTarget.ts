/**
 * @file The target system people connect to with OAuth in the local demo: a stub Jira and Confluence MCP server at
 * `https://atlassian.stub.test:4444/mcp` that accepts only tokens of its own
 * authorization server, issuer `https://atlassian.stub.test:4443`.
 *
 * The gateway reaches both only through the way out of the platform's
 * gateway, which reaches this container in the network `tenant` of
 * `deploy/demo/compose.yaml` and trusts the demo's authority
 * (`deploy/demo/.generated/tls`, written by `up.sh`), as a public one. A
 * person's browser trusts no such authority, so the authorization endpoint
 * is plain HTTP on loopback, `http://127.0.0.1:4202/authorize`, through the
 * port this container publishes; the gateway allows an authorization
 * endpoint on loopback with `upstream.isHttpAllowed`.
 *
 * The authorization server offers metadata (RFC 8414), Dynamic Client
 * Registration (RFC 7591), the code flow with PKCE S256 whose
 * `/authorize` shows a consent page (a form posted back to `/authorize`
 * with the account's name), refresh with rotation and revocation
 * (RFC 7009). Clients and tokens are kept in `STATE_FILE` (a volume of
 * `deploy/demo/compose.yaml`), so connections outlive a restart.
 */
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, request as httpRequest, type ServerResponse } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { startStubMcpServer } from "../../apps/service-mcp-gateway/test/support/stubs/servers/startStubMcpServer.ts";
import type { StubAuthorizationServer } from "../../apps/service-mcp-gateway/test/support/stubs/servers/interfaces/StubAuthorizationServer.ts";
import { atlassianTools } from "./demoServers.ts";

/** The issuer, as the gateway reaches it through the way out. */
const ISSUER = "https://atlassian.stub.test:4443";

/** Where a person's browser reaches the authorization endpoint. */
const BROWSER = "http://127.0.0.1:4202";

/** The certificate of `atlassian.stub.test` and its key, signed by the demo's authority. */
const tls = {
  cert: readFileSync(process.env["TLS_CERTIFICATE"] ?? "/run/demo-tls/atlassian.crt"),
  key: readFileSync(process.env["TLS_KEY"] ?? "/run/demo-tls/atlassian.key"),
};

/** A registered client. */
interface Client {
  readonly clientId: string;
  readonly clientSecret: string | undefined;
  readonly redirectUris: readonly string[];
}

/** A code issued by `/authorize`, until it is exchanged. */
interface IssuedCode {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly challenge: string;
  readonly account: string;
}

/** Where clients and tokens are kept between restarts. */
const STATE_FILE = process.env["OAUTH_TARGET_STATE"] ?? "/home/node/oauth-target.json";

/** The kept state, or an empty one. */
function load<Value>(key: string): Map<string, Value> {
  try {
    const saved = JSON.parse(readFileSync(STATE_FILE, "utf8")) as Record<string, [string, Value][]>;
    return new Map(saved[key] ?? []);
  } catch {
    return new Map();
  }
}

const clients = load<Client>("clients");
const codes = new Map<string, IssuedCode>();
/** One grant of a person to a client: its tokens share the grant's id. */
interface Grant {
  readonly clientId: string;
  readonly account: string;
  readonly grantId: string;
}

const refreshTokens = load<Grant>("refreshTokens");
const accessTokens = load<Grant & { readonly expiresAt: number }>("accessTokens");

/** Keeps clients and tokens after every change. */
function save(): void {
  try {
    writeFileSync(
      STATE_FILE,
      JSON.stringify({
        clients: [...clients],
        refreshTokens: [...refreshTokens],
        accessTokens: [...accessTokens],
      }),
    );
  } catch (error) {
    console.error(`The state could not be saved: ${String(error)}`);
  }
}

const issue = (prefix: string): string => `${prefix}-${randomBytes(16).toString("hex")}`;

/** A new access and refresh token of a grant; the access token lives one hour. */
function tokensFor(grant: Grant): Record<string, unknown> {
  const accessToken = issue("at");
  const refreshToken = issue("rt");
  accessTokens.set(accessToken, { ...grant, expiresAt: Date.now() + 3_600_000 });
  refreshTokens.set(refreshToken, grant);
  save();
  return { access_token: accessToken, token_type: "Bearer", expires_in: 3600, refresh_token: refreshToken };
}

/** The client a token request authenticates as: HTTP Basic, form secret or a public client. */
function authenticate(request: IncomingMessage, form: URLSearchParams): Client | undefined {
  const basic = /^Basic (.+)$/u.exec(request.headers.authorization ?? "")?.[1];
  if (basic !== undefined) {
    const [id = "", secret = ""] = Buffer.from(basic, "base64")
      .toString("utf8")
      .split(":")
      .map((part) => decodeURIComponent(part));
    const client = clients.get(id);
    return client?.clientSecret === secret ? client : undefined;
  }
  const client = clients.get(form.get("client_id") ?? "");
  if (client === undefined) return undefined;
  return client.clientSecret === undefined || form.get("client_secret") === client.clientSecret
    ? client
    : undefined;
}

/** The consent page: who the client is and a field for the account. */
function consentPage(parameters: URLSearchParams, client: Client): string {
  const hidden = [...parameters]
    .map(([name, value]) => `<input type="hidden" name="${escape(name)}" value="${escape(value)}">`)
    .join("");
  const back = new URL(client.redirectUris[0] ?? ISSUER).origin;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Demo Atlassian: allow access</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;color:#172b4d}
input[type=text]{width:100%;padding:.5rem;font-size:1rem;margin:.5rem 0 1rem}button{padding:.5rem 1rem;font-size:1rem;margin-right:.5rem}
.note{color:#5e6c84;font-size:.9rem}</style></head><body>
<h1>Allow access to Jira and Confluence?</h1>
<p>The Fundus MCP Gateway at <strong>${escape(back)}</strong> asks to act with your account in this demo
Jira and Confluence. It is a stub: no real Atlassian account is involved.</p>
<form method="post" action="/authorize">${hidden}
<label for="account">Your demo account</label>
<input type="text" id="account" name="account" value="demo.user" required>
<button type="submit" name="decision" value="approve">Allow</button>
<button type="submit" name="decision" value="deny">Deny</button></form>
<p class="note">Stub authorization server of the local demo (deploy/demo).</p></body></html>`;
}

/** HTML escaping of a text. */
function escape(text: string): string {
  return text.replace(/[&<>"']/gu, (character) => `&#${character.charCodeAt(0)};`);
}

/** Answers `/authorize`: the consent page on `GET`, the redirect back with a code (or the refusal) on `POST`. */
function authorize(response: ServerResponse, parameters: URLSearchParams, decided: boolean): void {
  const client = clients.get(parameters.get("client_id") ?? "");
  const redirectUri = parameters.get("redirect_uri") ?? "";
  if (client === undefined || !client.redirectUris.includes(redirectUri)) {
    return json(response, 400, {
      error: "invalid_request",
      error_description: "Unknown client or redirect URI.",
    });
  }
  if (!decided) {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    response.end(consentPage(parameters, client));
    return;
  }
  const target = new URL(redirectUri);
  const state = parameters.get("state");
  if (state !== null) target.searchParams.set("state", state);
  target.searchParams.set("iss", ISSUER);
  const account = (parameters.get("account") ?? "").trim();
  if (
    parameters.get("decision") !== "approve" ||
    account === "" ||
    parameters.get("response_type") !== "code" ||
    parameters.get("code_challenge_method") !== "S256"
  ) {
    target.searchParams.set("error", "access_denied");
  } else {
    const code = issue("code");
    codes.set(code, {
      clientId: client.clientId,
      redirectUri,
      challenge: parameters.get("code_challenge") ?? "",
      account,
    });
    target.searchParams.set("code", code);
  }
  response.writeHead(303, { location: target.href }).end();
}

async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? "/", ISSUER);
  if (request.method === "GET" && url.pathname === "/.well-known/oauth-authorization-server") {
    return json(response, 200, {
      issuer: ISSUER,
      authorization_endpoint: `${BROWSER}/authorize`,
      token_endpoint: `${ISSUER}/token`,
      registration_endpoint: `${ISSUER}/register`,
      revocation_endpoint: `${ISSUER}/revoke`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
      authorization_response_iss_parameter_supported: true,
      scopes_supported: ["read"],
    });
  }
  if (request.method === "POST" && url.pathname === "/register") {
    const body = JSON.parse((await readBody(request)) || "{}") as Record<string, unknown>;
    const redirectUris = Array.isArray(body["redirect_uris"]) ? (body["redirect_uris"] as string[]) : [];
    const method =
      typeof body["token_endpoint_auth_method"] === "string" ? body["token_endpoint_auth_method"] : "";
    const client: Client = {
      clientId: issue("client"),
      clientSecret: method === "none" ? undefined : issue("secret"),
      redirectUris,
    };
    clients.set(client.clientId, client);
    save();
    return json(response, 201, {
      client_id: client.clientId,
      ...(client.clientSecret === undefined ? {} : { client_secret: client.clientSecret }),
      client_secret_expires_at: 0,
      redirect_uris: redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: method === "none" ? "none" : method || "client_secret_basic",
    });
  }
  if (url.pathname === "/authorize" && request.method === "GET") {
    return authorize(response, url.searchParams, false);
  }
  if (url.pathname === "/authorize" && request.method === "POST") {
    return authorize(response, new URLSearchParams(await readBody(request)), true);
  }
  if (request.method === "POST" && url.pathname === "/token") {
    const form = new URLSearchParams(await readBody(request));
    const client = authenticate(request, form);
    if (client === undefined) return json(response, 401, { error: "invalid_client" });
    if (form.get("grant_type") === "authorization_code") {
      const code = codes.get(form.get("code") ?? "");
      codes.delete(form.get("code") ?? "");
      const verifier = form.get("code_verifier") ?? "";
      if (
        code === undefined ||
        code.clientId !== client.clientId ||
        code.redirectUri !== form.get("redirect_uri") ||
        createHash("sha256").update(verifier).digest("base64url") !== code.challenge
      ) {
        return json(response, 400, { error: "invalid_grant" });
      }
      return json(
        response,
        200,
        tokensFor({ clientId: client.clientId, account: code.account, grantId: issue("grant") }),
      );
    }
    if (form.get("grant_type") === "refresh_token") {
      const token = form.get("refresh_token") ?? "";
      const grant = refreshTokens.get(token);
      if (grant === undefined || grant.clientId !== client.clientId)
        return json(response, 400, { error: "invalid_grant" });
      refreshTokens.delete(token);
      return json(response, 200, tokensFor(grant));
    }
    return json(response, 400, { error: "unsupported_grant_type" });
  }
  if (request.method === "POST" && url.pathname === "/revoke") {
    const token = new URLSearchParams(await readBody(request)).get("token") ?? "";
    // Revoking either token ends the whole grant (RFC 7009 §2.1), and only that grant.
    const grantId = (refreshTokens.get(token) ?? accessTokens.get(token))?.grantId;
    if (grantId !== undefined) {
      for (const [refresh, held] of refreshTokens)
        if (held.grantId === grantId) refreshTokens.delete(refresh);
      for (const [access, held] of accessTokens) if (held.grantId === grantId) accessTokens.delete(access);
      save();
    }
    return json(response, 200, {});
  }
  return json(response, 404, { error: "not_found" });
}

/** The body of a request as text. */
async function readBody(request: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  for await (const chunk of request) parts.push(chunk as Buffer);
  return Buffer.concat(parts).toString("utf8");
}

/** Writes a JSON body. */
function json(response: ServerResponse, status: number, value: unknown): void {
  response
    .writeHead(status, { "content-type": "application/json", "cache-control": "no-store" })
    .end(JSON.stringify(value));
}

/** Answers a request of the authorization server, over HTTP for the browser or HTTPS for the gateway. */
function serve(request: IncomingMessage, response: ServerResponse): void {
  handle(request, response).catch(() => {
    if (!response.headersSent) response.writeHead(500).end();
    else response.destroy();
  });
}

createServer(serve).listen(4202, "0.0.0.0", () => {
  console.log(`Stub authorization endpoint for browsers listening at ${BROWSER}`);
});
createHttpsServer(tls, serve).listen(4443, "0.0.0.0", () => {
  console.log(`Stub authorization server listening at ${ISSUER}`);
});

// The MCP server names this authorization server in its Protected Resource
// Metadata and accepts the access tokens it issued, until they expire.
const authorizationServer = {
  issuer: ISSUER,
  acceptsToken: (token: string) => (accessTokens.get(token)?.expiresAt ?? 0) > Date.now(),
} as unknown as StubAuthorizationServer;
const mcp = await startStubMcpServer({
  host: "127.0.0.1",
  port: 4203,
  origin: "https://atlassian.stub.test:4444",
  tools: atlassianTools,
  authorizationServer,
});
// The MCP server over HTTPS, in front of the stub on loopback.
createHttpsServer(tls, (incoming, outgoing) => {
  const proxied = httpRequest(
    { host: "127.0.0.1", port: 4203, method: incoming.method, path: incoming.url, headers: incoming.headers },
    (answer) => {
      outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(outgoing);
    },
  );
  proxied.once("error", () => outgoing.destroy());
  incoming.pipe(proxied);
}).listen(4444, "0.0.0.0", () => {
  console.log(`Stub Jira and Confluence MCP server listening at ${mcp.url}`);
});
