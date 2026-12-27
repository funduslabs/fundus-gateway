import type { IOAuthGrant } from "@fundusstack/server-sdk/secrets";

/**
 * The columns of `connections_connection` that hold a grant, encrypted as the OAuth client returned it.
 *
 * @param grant - The encrypted grant of the OAuth client.
 * @returns The columns, with `null` for a refresh token, expiry or scopes the grant lacks.
 */
export function grantColumnsOf(grant: IOAuthGrant): {
  readonly issuer: string;
  readonly clientId: string;
  readonly accessToken: string;
  readonly refreshToken: string | null;
  readonly expiresAt: Date | null;
  readonly scopes: string[] | null;
} {
  return {
    issuer: grant.issuer,
    clientId: grant.clientId,
    accessToken: grant.accessToken,
    refreshToken: grant.refreshToken ?? null,
    expiresAt: grant.expiresAt ?? null,
    scopes: grant.scopes === undefined ? null : [...grant.scopes],
  };
}
