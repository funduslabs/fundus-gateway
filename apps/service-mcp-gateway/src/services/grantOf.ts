import type { IOAuthGrant } from "@fundusstack/server-sdk/secrets";
import type { IConnectionRow } from "../interfaces/IConnectionRow.ts";

/**
 * The encrypted grant of a connection row, as the OAuth client takes it.
 *
 * @param row - The stored connection.
 * @returns The grant, without the refresh token, expiry or scopes the row holds as `null`.
 */
export function grantOf(row: IConnectionRow): IOAuthGrant {
  return {
    issuer: row.issuer,
    clientId: row.clientId,
    accessToken: row.accessToken,
    ...(row.refreshToken === null ? {} : { refreshToken: row.refreshToken }),
    ...(row.expiresAt === null ? {} : { expiresAt: row.expiresAt }),
    ...(row.scopes === null ? {} : { scopes: row.scopes }),
  };
}
