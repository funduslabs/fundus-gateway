import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { testClientSecret } from "../testClientSecret.ts";

/**
 * Requests the gateway's own access token for a tenant at the fake
 * platform (client credentials grant, `client_secret_basic`): a JWT the
 * platform signs with the same keys, but for the audience `platform`, as
 * the gateway uses it for calls to the platform API.
 */
export async function requestPlatformAccessToken(platformUrl: string, tenantId: string): Promise<string> {
  const response = await fetch(`${platformUrl}/api/platform/v1/auth/oauth/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${SLUG}:${testClientSecret}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      resource: `urn:fundus:tenant:${tenantId}`,
    }),
  });
  if (!response.ok)
    throw new Error(`The fake platform refused the token: ${response.status} ${await response.text()}`);
  const { access_token: accessToken } = (await response.json()) as { access_token: string };
  return accessToken;
}
