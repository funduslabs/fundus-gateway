import { createHash, randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { StubAuthorizationServer } from "./interfaces/StubAuthorizationServer.ts";
import type { StubAuthorizationServerInput } from "./interfaces/StubAuthorizationServerInput.ts";
import type { StubClient } from "./interfaces/StubClient.ts";
import type { StubTokenRequest } from "./interfaces/StubTokenRequest.ts";

/** A code issued by `/authorize`, until it is exchanged. */
interface IssuedCode {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly challenge: string;
  readonly subject: string;
  readonly scope: string | undefined;
}

/** A refresh token and what it renews. */
interface IssuedRefresh {
  readonly clientId: string;
  readonly subject: string;
  readonly scope: string | undefined;
}

/**
 * Starts an OAuth authorization server for tests, on `127.0.0.1` unless `host` says otherwise: metadata
 * (RFC 8414) at its root issuer, Dynamic Client Registration (RFC 7591),
 * the code flow with PKCE S256 whose `/authorize` consents at once for the
 * person named in the `X-Stub-Subject` header (or declines with
 * `access_denied`), refresh with rotation, and revocation (RFC 7009). The
 * stub MCP server accepts the access tokens it issued (`acceptsToken`). It
 * records every token request and every revocation, and can expire every
 * access token or end every grant at once.
 */
export async function startStubAuthorizationServer(
  input: StubAuthorizationServerInput = {},
): Promise<StubAuthorizationServer> {
  let origin = "";
  let counter = 0;
  const clients = new Map<string, StubClient>(
    (input.clients ?? []).map((client) => [client.clientId, client]),
  );
  const codes = new Map<string, IssuedCode>();
  const refreshTokens = new Map<string, IssuedRefresh>();
  const accessTokens = new Map<string, { readonly subject: string; expired: boolean }>();
  const tokenRequests: StubTokenRequest[] = [];
  const issued: string[] = [];
  const revokedSubjects: string[] = [];
  let decision: "approve" | "deny" = "approve";

  const issue = (prefix: string): string => {
    counter += 1;
    return `${prefix}-${String(counter)}-${randomBytes(6).toString("hex")}`;
  };

  const tokensFor = (grant: IssuedRefresh): Record<string, unknown> => {
    const accessToken = issue("at");
    const refreshToken = issue("rt");
    accessTokens.set(accessToken, { subject: grant.subject, expired: false });
    issued.push(accessToken, refreshToken);
    refreshTokens.set(refreshToken, grant);
    return {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: input.accessTokenLifetime ?? 3600,
      refresh_token: refreshToken,
      ...(grant.scope === undefined ? {} : { scope: grant.scope }),
    };
  };

  const authenticate = (
    request: IncomingMessage,
    form: URLSearchParams,
  ): { readonly client: StubClient; readonly method: string } | undefined => {
    const basic = /^Basic (.+)$/u.exec(request.headers.authorization ?? "");
    if (basic?.[1] !== undefined) {
      const [id = "", secret = ""] = Buffer.from(basic[1], "base64")
        .toString("utf8")
        .split(":")
        .map((part) => decodeURIComponent(part));
      const client = clients.get(id);
      return client?.clientSecret === secret ? { client, method: "client_secret_basic" } : undefined;
    }
    const client = clients.get(form.get("client_id") ?? "");
    if (client === undefined) return undefined;
    if (client.clientSecret === undefined) return { client, method: "none" };
    return form.get("client_secret") === client.clientSecret
      ? { client, method: "client_secret_post" }
      : undefined;
  };

  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const url = new URL(request.url ?? "/", origin);
    if (request.method === "GET" && url.pathname === "/.well-known/oauth-authorization-server") {
      return json(response, 200, {
        issuer: origin,
        authorization_endpoint: `${origin}/authorize`,
        token_endpoint: `${origin}/token`,
        ...(input.registration === false ? {} : { registration_endpoint: `${origin}/register` }),
        revocation_endpoint: `${origin}/revoke`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post", "none"],
        authorization_response_iss_parameter_supported: true,
        scopes_supported: input.scopes ?? ["read"],
      });
    }
    if (request.method === "POST" && url.pathname === "/register" && input.registration !== false) {
      const body = JSON.parse((await readBody(request)) || "{}") as Record<string, unknown>;
      const redirectUris = Array.isArray(body["redirect_uris"]) ? (body["redirect_uris"] as string[]) : [];
      const method =
        typeof body["token_endpoint_auth_method"] === "string" ? body["token_endpoint_auth_method"] : "";
      const client: StubClient = {
        clientId: issue("client"),
        redirectUris,
        ...(method === "none" ? {} : { clientSecret: issue("secret") }),
      };
      clients.set(client.clientId, client);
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
    if (request.method === "GET" && url.pathname === "/authorize") {
      const parameters = url.searchParams;
      const client = clients.get(parameters.get("client_id") ?? "");
      const redirectUri = parameters.get("redirect_uri") ?? "";
      if (client === undefined || !client.redirectUris.includes(redirectUri)) {
        return json(response, 400, { error: "invalid_request" });
      }
      const target = new URL(redirectUri);
      const state = parameters.get("state");
      if (state !== null) target.searchParams.set("state", state);
      target.searchParams.set("iss", origin);
      const subject = request.headers["x-stub-subject"];
      if (
        decision === "deny" ||
        typeof subject !== "string" ||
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
          subject,
          scope: parameters.get("scope") ?? undefined,
        });
        target.searchParams.set("code", code);
      }
      response.writeHead(302, { location: target.href }).end();
      return;
    }
    if (request.method === "POST" && url.pathname === "/token") {
      const form = new URLSearchParams(await readBody(request));
      const grantType = form.get("grant_type") ?? "";
      const authenticated = authenticate(request, form);
      tokenRequests.push({
        grantType,
        clientId: authenticated?.client.clientId ?? form.get("client_id") ?? "",
        ...(authenticated === undefined ? {} : { authMethod: authenticated.method }),
        ...(form.get("resource") === null ? {} : { resource: form.get("resource") ?? "" }),
      });
      if (authenticated === undefined) return json(response, 401, { error: "invalid_client" });
      if (grantType === "authorization_code") {
        const code = codes.get(form.get("code") ?? "");
        codes.delete(form.get("code") ?? "");
        const verifier = form.get("code_verifier") ?? "";
        if (
          code === undefined ||
          code.clientId !== authenticated.client.clientId ||
          code.redirectUri !== form.get("redirect_uri") ||
          createHash("sha256").update(verifier).digest("base64url") !== code.challenge
        ) {
          return json(response, 400, { error: "invalid_grant" });
        }
        return json(response, 200, tokensFor(code));
      }
      if (grantType === "refresh_token") {
        const token = form.get("refresh_token") ?? "";
        const grant = refreshTokens.get(token);
        if (grant === undefined || grant.clientId !== authenticated.client.clientId) {
          return json(response, 400, { error: "invalid_grant" });
        }
        // Rotation: the old refresh token ends with this use.
        refreshTokens.delete(token);
        return json(response, 200, tokensFor(grant));
      }
      return json(response, 400, { error: "unsupported_grant_type" });
    }
    if (request.method === "POST" && url.pathname === "/revoke") {
      const form = new URLSearchParams(await readBody(request));
      const token = form.get("token") ?? "";
      const refresh = refreshTokens.get(token);
      const subject = refresh?.subject ?? accessTokens.get(token)?.subject;
      if (subject !== undefined) revokedSubjects.push(subject);
      refreshTokens.delete(token);
      accessTokens.delete(token);
      // Revoking a refresh token ends the access tokens of its grant too (RFC 7009 §2.1).
      if (refresh !== undefined) {
        for (const access of accessTokens.values())
          if (access.subject === refresh.subject) access.expired = true;
      }
      return json(response, 200, {});
    }
    return json(response, 404, { error: "not_found" });
  };

  const server = createServer((request, response) => {
    handle(request, response).catch(() => {
      if (!response.headersSent) response.writeHead(500).end();
      else response.destroy();
    });
  });
  const host = input.host ?? "127.0.0.1";
  await new Promise<void>((resolve) => server.listen(input.port ?? 0, host, resolve));
  origin = input.origin ?? `http://${host}:${(server.address() as AddressInfo).port}`;

  return {
    issuer: origin,
    tokenRequests,
    registeredClients: () => [...clients.values()],
    issuedTokens: () => [...issued],
    revokedSubjects: () => [...revokedSubjects],
    addClient(client) {
      clients.set(client.clientId, client);
    },
    acceptsToken: (token) => accessTokens.get(token)?.expired === false,
    subjectOf: (token) => accessTokens.get(token)?.subject,
    setDecision(next) {
      decision = next;
    },
    expireAccessTokens() {
      for (const token of accessTokens.values()) token.expired = true;
    },
    endGrants() {
      refreshTokens.clear();
      for (const token of accessTokens.values()) token.expired = true;
    },
    endGrantsOf(subject) {
      for (const [token, grant] of refreshTokens) if (grant.subject === subject) refreshTokens.delete(token);
      for (const token of accessTokens.values()) if (token.subject === subject) token.expired = true;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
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
