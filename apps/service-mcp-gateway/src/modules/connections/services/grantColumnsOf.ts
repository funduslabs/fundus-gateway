import type { OAuthGrant } from "@fundusstack/secrets";

/** The columns of `connections_connection` that hold a grant, encrypted as the OAuth client returned it. */
export function grantColumnsOf(grant: OAuthGrant): {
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
