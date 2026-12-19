import { err, type IResult, ok } from "@fundusstack/core";
import { callApi } from "./callApi.ts";
import type { CookieJar } from "./CookieJar.ts";
import { environment } from "./environment.ts";
import { expectStatus } from "./expectStatus.ts";
import { installationError } from "./installationError.ts";
import type { IAuthorizationServerMetadata } from "./interfaces/IAuthorizationServerMetadata.ts";
import type { IConnectedClient } from "./interfaces/IConnectedClient.ts";
import type { IHttpRequest } from "./interfaces/IHttpRequest.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";
import { pkce } from "./pkce.ts";
import { sendMcpRequest } from "./sendMcpRequest.ts";
import { sendRequest } from "./sendRequest.ts";

/** The challenge of a `401` at a protected resource (RFC 9728 §5.1). */
const CHALLENGE = /^Bearer resource_metadata="([^"]+)"$/u;

/** The loopback redirect URI of a desktop MCP client (RFC 8252); never called. */
const REDIRECT_URI = "http://127.0.0.1:33418/callback";

/** Sends a request and reads its JSON body, answered with `status`. */
async function readJson<TBody>(
  request: IHttpRequest,
  status: number,
  what: string,
): Promise<IResult<TBody, IInstallationError>> {
  const answer = await sendRequest(request);
  return answer.isOk ? expectStatus<TBody>(answer.value, status, what) : answer;
}

/**
 * Connects an MCP client to `mcpUrl` as Claude or Cursor does: discovers the authorization server through the
 * `401`, registers a public client (RFC 7591) named `clientName` and, for every token, sends
 * the console session `browser` through the authorization request, the
 * consent of the first time and the token exchange (RFC 8707 `resource`).
 *
 * @param mcpUrl - The MCP URL of a server or virtual server at the installation.
 * @param browser - The console session of the person the client acts for.
 * @param clientName - The `client_name` the client registers with.
 * @returns The registered client, which asks for tokens, or the step that failed.
 */
export async function connectClient(
  mcpUrl: string,
  browser: CookieJar,
  clientName = "Benchmark",
): Promise<IResult<IConnectedClient, IInstallationError>> {
  const challenge = await sendMcpRequest(mcpUrl, "tools/list");
  if (!challenge.isOk) return challenge;
  const metadataUrl = CHALLENGE.exec(challenge.value.headers["www-authenticate"] ?? "")?.[1];
  if (metadataUrl === undefined)
    return err(installationError(`The MCP URL answered ${challenge.value.status} without a challenge.`));
  const resource = await readJson<{ authorization_servers: string[] }>(
    { url: metadataUrl },
    200,
    "The resource metadata",
  );
  if (!resource.isOk) return resource;
  const read = await readJson<IAuthorizationServerMetadata>(
    { url: new URL("/.well-known/oauth-authorization-server", resource.value.authorization_servers[0]).href },
    200,
    "The authorization server's metadata",
  );
  if (!read.isOk) return read;
  const metadata = read.value;
  if (metadata.registration_endpoint === undefined)
    return err(installationError("The platform offers no registration."));
  const registered = await readJson<{ client_id: string }>(
    {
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
    },
    201,
    "The registration of the benchmark client",
  );
  if (!registered.isOk) return registered;
  const clientId = registered.value.client_id;

  const codeOf = async (url: URL): Promise<IResult<string, IInstallationError>> => {
    const answer = await sendRequest({ url: url.href, jar: browser });
    if (!answer.isOk) return answer;
    const response = answer.value;
    const location = response.headers["location"];
    if (response.status !== 302 && response.status !== 303) {
      return err(
        installationError(`${url.href} answered ${response.status}: ${response.text.slice(0, 500)}`),
      );
    }
    let redirect = new URL(location ?? "", url);
    if (`${redirect.origin}${redirect.pathname}` === `${environment.baseUrl}/consent`) {
      const decision = await callApi({
        method: "POST",
        path: `/api/platform/v1/auth/authorizations/${redirect.searchParams.get("authorization")}/decision`,
        jar: browser,
        body: { data: { type: "authorization-decisions", attributes: { approved: true } } },
      });
      if (!decision.isOk) return decision;
      const decided = expectStatus<{ meta: { redirectUri: string } }>(decision.value, 200, "The consent");
      if (!decided.isOk) return decided;
      redirect = new URL(decided.value.meta.redirectUri);
    }
    const code = redirect.searchParams.get("code");
    if (code === null)
      return err(installationError(`The authorization ended without a code: ${redirect.href}`));
    return ok(code);
  };

  return ok({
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
      if (!code.isOk) return code;
      const tokens = await readJson<{ access_token: string }>(
        {
          method: "POST",
          url: metadata.token_endpoint,
          headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            client_id: clientId,
            code: code.value,
            redirect_uri: REDIRECT_URI,
            code_verifier: verifier,
            resource: mcpUrl,
          }).toString(),
        },
        200,
        "The token exchange",
      );
      return tokens.isOk ? ok(tokens.value.access_token) : tokens;
    },
  });
}
