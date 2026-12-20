import { createHash, randomBytes } from "node:crypto";
import type { RealOrganization } from "../interfaces/RealPlatform.ts";
import type { PlatformSession } from "./PlatformSession.ts";

/** The platform's authentication API. */
const AUTH = "/api/platform/v1/auth";

/** Where the applications of the tests send the browser back to: a loopback URL of a native client. */
const REDIRECT_URI = "http://127.0.0.1/callback";

/**
 * Registers an OAuth application at a tenant, as an MCP client registers
 * itself (dynamic client registration, a public client), and returns its
 * `client_id`.
 */
export async function registerApplication(
  organization: RealOrganization,
  client: PlatformSession,
): Promise<string> {
  const registered = await client.expect<{ client_id: string }>({
    host: organization.host,
    method: "POST",
    path: `${AUTH}/oauth/register`,
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_name: `app-${randomBytes(4).toString("hex")}`,
      redirect_uris: [REDIRECT_URI],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    }),
    status: 201,
  });
  return registered.client_id;
}

/** Input of `authorizeApplication`. */
export interface AuthorizeApplicationInput {
  readonly organization: RealOrganization;
  /** The signed-in session of the user who authorizes the application. */
  readonly user: PlatformSession;
  /** A session without cookies, the application's own. */
  readonly client: PlatformSession;
  readonly clientId: string;
}

/**
 * Runs the authorization code flow with PKCE for the product `mcp-gateway`
 * as the user's browser and the application do: authorize, the consent
 * screen's approval when asked, and the code exchange. Returns the OAuth
 * access token (`foat_…`), which works for the product alone.
 */
export async function authorizeApplication(input: AuthorizeApplicationInput): Promise<string> {
  const { organization, user, client, clientId } = input;
  const verifier = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    state: "test",
    resource: `https://${organization.host}/api/mcp-gateway/v1/mcp/any`,
  });
  const authorized = await user.send({
    host: organization.host,
    method: "GET",
    path: `${AUTH}/oauth/authorize?${query}`,
  });
  const code = await codeOf(input, new URL(authorized.headers["location"] ?? "", "https://invalid"));
  const tokens = await client.expect<{ access_token: string }>({
    host: organization.host,
    method: "POST",
    path: `${AUTH}/oauth/token`,
    headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier,
    }).toString(),
    status: 200,
  });
  return tokens.access_token;
}

/** The code of the redirect after authorize, approving the consent screen first when it asks. */
async function codeOf(input: AuthorizeApplicationInput, location: URL): Promise<string> {
  let redirect = location;
  const authorizationId = location.searchParams.get("authorization");
  if (authorizationId !== null) {
    const decided = await input.user.expect<{ meta: { redirectUri: string } }>({
      host: input.organization.host,
      method: "POST",
      path: `${AUTH}/authorizations/${authorizationId}/decide`,
      body: JSON.stringify({ data: { type: "authorization-decisions", attributes: { isApproved: true } } }),
      status: 200,
    });
    redirect = new URL(decided.meta.redirectUri);
  }
  const code = redirect.searchParams.get("code");
  if (code === null) throw new Error(`The authorization gave no code: ${redirect.href}`);
  return code;
}
