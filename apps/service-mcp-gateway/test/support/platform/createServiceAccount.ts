import { randomBytes } from "node:crypto";
import type { RealOrganization, RealPrincipal } from "../interfaces/RealPlatform.ts";
import type { PlatformSession } from "./PlatformSession.ts";

/** The platform's API. */
const API = "/api/platform/v1";

/**
 * Creates a service account of a tenant as its owner does, with the owner
 * as its owner and a client secret, and takes an access token for the
 * product `mcp-gateway` with the grant `client_credentials` at the tenant's
 * host: an opaque `fcat_…` token that `service-gateway` accepts as a bearer
 * token for the product alone.
 */
export async function createServiceAccount(
  organization: RealOrganization,
  newSession: () => PlatformSession,
): Promise<RealPrincipal> {
  const { owner, host } = organization;
  const me = await owner.expect<{ data: { id: string } }>({
    host,
    method: "GET",
    path: `${API}/auth/me`,
    status: 200,
  });
  const created = await owner.expect<{ data: { id: string } }>({
    host,
    method: "POST",
    path: `${API}/organization/service-accounts`,
    body: JSON.stringify({
      data: {
        type: "service-accounts",
        attributes: { name: `sa-${randomBytes(6).toString("hex")}` },
        relationships: { owner: { data: { type: "users", id: me.data.id } } },
      },
    }),
    status: 201,
  });
  const { id } = created.data;
  const credential = await owner.expect<{ meta: { credential: string } }>({
    host,
    method: "POST",
    path: `${API}/organization/service-accounts/${id}/service-account-credentials`,
    body: JSON.stringify({
      data: { type: "service-account-credentials", attributes: { kind: "secret", name: "test" } },
    }),
    status: 201,
  });
  const client = newSession();
  const token = await client.expect<{ access_token: string }>({
    host,
    method: "POST",
    path: `${API}/auth/oauth/token`,
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
      authorization: `Basic ${Buffer.from(`${id}:${credential.meta.credential}`).toString("base64")}`,
    },
    body: new URLSearchParams({ grant_type: "client_credentials", audience: "mcp-gateway" }).toString(),
    status: 200,
  });
  return {
    id,
    type: "service_account",
    headersOf: (requestHost, method) => ({
      ...client.headersOf(requestHost, method),
      authorization: `Bearer ${token.access_token}`,
    }),
  };
}
