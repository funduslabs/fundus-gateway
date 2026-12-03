import { callApi } from "../support/callApi.ts";
import type { CookieJar } from "../support/CookieJar.ts";
import type { AuthorizationServerMetadata } from "../support/E2eWorld.ts";
import { environment } from "../support/environment.ts";
import { expectStatus } from "../support/expectStatus.ts";
import { pkce } from "../support/pkce.ts";
import { sendMcpRequest } from "../support/sendMcpRequest.ts";
import { sendRequest } from "../support/sendRequest.ts";

/** The challenge of a `401` at a protected resource (RFC 9728 §5.1). */
const CHALLENGE = /^Bearer resource_metadata="([^"]+)"$/u;

/** The loopback redirect URI of a desktop MCP client (RFC 8252); never called. */
const REDIRECT_URI = "http://127.0.0.1:33418/callback";

/** An MCP client of the benchmark, registered at the platform, that asks for tokens with the person's console session. */
export interface BenchmarkClient {
  /** A fresh access token for the MCP URL, through the authorization code flow with PKCE. */
  accessToken(): Promise<string>;
}

/**
 * Connects an MCP client to `mcpUrl` as the end-to-end suite does, but
 * without its checks: discovers the authorization server through the
 * `401`, registers a public client (RFC 7591) named `clientName` and, for every token, sends
 * the console session `browser` through the authorization request, the
 * consent of the first time and the token exchange (RFC 8707 `resource`).
 */
export async function connectClient(
  mcpUrl: string,
  browser: CookieJar,
  clientName = "Benchmark",
): Promise<BenchmarkClient> {
  const challenge = await sendMcpRequest(mcpUrl, "tools/list");
  const metadataUrl = CHALLENGE.exec(challenge.headers["www-authenticate"] ?? "")?.[1];
  if (metadataUrl === undefined)
    throw new Error(`The MCP URL answered ${challenge.status} without a challenge.`);
  const resource = expectStatus<{ authorization_servers: string[] }>(
    await sendRequest({ url: metadataUrl }),
    200,
    "The resource metadata",
  );
  const metadata = expectStatus<AuthorizationServerMetadata>(
    await sendRequest({
      url: new URL("/.well-known/oauth-authorization-server", resource.authorization_servers[0]).href,
    }),
    200,
    "The authorization server's metadata",
  );
  if (metadata.registration_endpoint === undefined) throw new Error("The platform offers no registration.");
  const { client_id: clientId } = expectStatus<{ client_id: string }>(
    await sendRequest({
      method: "POST",
      url: metadata.registration_endpoint,
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        client_name: clientName,
        redirect_uris: [REDIRECT_URI],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      }),
    }),
    201,
    "The registration of the benchmark client",
  );

  const codeOf = async (url: URL): Promise<string> => {
    const response = await sendRequest({ url: url.href, jar: browser });
    const location = response.headers["location"];
    if (response.status !== 302 && response.status !== 303) {
      throw new Error(`${url.href} answered ${response.status}: ${response.text.slice(0, 500)}`);
    }
    let redirect = new URL(location ?? "", url);
    if (`${redirect.origin}${redirect.pathname}` === `${environment.baseUrl}/consent`) {
      const decided = expectStatus<{ meta: { redirectUri: string } }>(
        await callApi({
          method: "POST",
          path: `/api/platform/v1/auth/authorizations/${redirect.searchParams.get("authorization")}/decision`,
          jar: browser,
          body: { data: { type: "authorization-decisions", attributes: { approved: true } } },
        }),
        200,
        "The consent",
      );
      redirect = new URL(decided.meta.redirectUri);
    }
    const code = redirect.searchParams.get("code");
    if (code === null) throw new Error(`The authorization ended without a code: ${redirect.href}`);
    return code;
  };

  return {
    async accessToken() {
      const { verifier, challenge: codeChallenge } = pkce();
      const authorize = new URL(metadata.authorization_endpoint);
      authorize.search = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: REDIRECT_URI,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
        state: `benchmark-${Date.now()}`,
        resource: mcpUrl,
      }).toString();
      const code = await codeOf(authorize);
      const tokens = expectStatus<{ access_token: string }>(
        await sendRequest({
          method: "POST",
          url: metadata.token_endpoint,
          headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            client_id: clientId,
            code,
            redirect_uri: REDIRECT_URI,
            code_verifier: verifier,
            resource: mcpUrl,
          }).toString(),
        }),
        200,
        "The token exchange",
      );
      return tokens.access_token;
    },
  };
}
