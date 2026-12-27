import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { authorizationCodeOf } from "./authorizationCodeOf.ts";
import type { CookieJar } from "./CookieJar.ts";
import { installationError } from "./installationError.ts";
import type { IAuthorizationServerMetadata } from "./interfaces/IAuthorizationServerMetadata.ts";
import type { IConnectedClient } from "./interfaces/IConnectedClient.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";
import type { IRequestAccessTokenArgs } from "./interfaces/IRequestAccessTokenArgs.ts";
import { pkce } from "./pkce.ts";
import { readJson } from "./readJson.ts";
import { sendMcpRequest } from "./sendMcpRequest.ts";

/** The challenge of a `401` at a protected resource (RFC 9728 §5.1). */
const CHALLENGE = /^Bearer resource_metadata="([^"]+)"$/u;

/** The loopback redirect URI of a desktop MCP client (RFC 8252); never called. */
const REDIRECT_URI = "http://127.0.0.1:33418/callback";

/**
 * Discovers the authorization server of an MCP URL through its `401` and the resource metadata.
 *
 * @param mcpUrl - The MCP URL of a server or virtual server at the installation.
 * @returns The authorization server's metadata and its registration endpoint, or the step that failed.
 */
async function discoverAuthorizationServer(
  mcpUrl: string,
): Promise<
  IResult<{ metadata: IAuthorizationServerMetadata; registrationEndpoint: string }, IInstallationError>
> {
  const challenge = await sendMcpRequest({ url: mcpUrl, method: "tools/list" });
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
  const registrationEndpoint = read.value.registration_endpoint;
  if (registrationEndpoint === undefined)
    return err(installationError("The platform offers no registration."));
  return ok({ metadata: read.value, registrationEndpoint });
}

/**
 * Registers a public client (RFC 7591).
 *
 * @param registrationEndpoint - The registration endpoint of the authorization server.
 * @param clientName - The `client_name` the client registers with.
 * @returns The id of the registered client, or why the registration failed.
 */
async function registerClient(
  registrationEndpoint: string,
  clientName: string,
): Promise<IResult<string, IInstallationError>> {
  const registered = await readJson<{ client_id: string }>(
    {
      method: "POST",
      url: registrationEndpoint,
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
  return registered.isOk ? ok(registered.value.client_id) : registered;
}
/**
 * A token of the client: the authorization request with PKCE, the consent of the first time and the token
 * exchange (RFC 8707 `resource`).
 *
 * @param args - The MCP URL, the console session, the authorization server's metadata and the client's id.
 * @returns The access token, or the step that failed.
 */
async function requestAccessToken(
  args: IRequestAccessTokenArgs,
): Promise<IResult<string, IInstallationError>> {
  const { mcpUrl, metadata, clientId } = args;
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
  const code = await authorizationCodeOf(authorize, args.browser);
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
  const discovered = await discoverAuthorizationServer(mcpUrl);
  if (!discovered.isOk) return discovered;
  const { metadata, registrationEndpoint } = discovered.value;
  const clientId = await registerClient(registrationEndpoint, clientName);
  if (!clientId.isOk) return clientId;
  return ok({
    async accessToken() {
      return await requestAccessToken({ mcpUrl, browser, metadata, clientId: clientId.value });
    },
  });
}
