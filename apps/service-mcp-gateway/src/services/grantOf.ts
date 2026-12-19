import type { OAuthGrant } from "@fundusstack/secrets";
import type { IConnectionRow } from "../interfaces/IConnectionRow.ts";

/** The encrypted grant of a connection row, as the OAuth client takes it. */
export function grantOf(row: IConnectionRow): OAuthGrant {
  return {
    issuer: row.issuer,
    clientId: row.clientId,
    accessToken: row.accessToken,
    ...(row.refreshToken === null ? {} : { refreshToken: row.refreshToken }),
    ...(row.expiresAt === null ? {} : { expiresAt: row.expiresAt }),
    ...(row.scopes === null ? {} : { scopes: row.scopes }),
  };
}
