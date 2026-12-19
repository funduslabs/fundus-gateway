import { REFRESH_AHEAD_MS } from "../constants/REFRESH_AHEAD_MS.ts";
import type { IConnectionRow } from "../interfaces/IConnectionRow.ts";

/**
 * Whether the access token of a connection expires within `refreshAheadMs` or has expired.
 *
 * @param row - The connection's row.
 * @returns Whether it is renewed before it is sent.
 */
export function isTokenExpiring(row: IConnectionRow): boolean {
  return row.expiresAt !== null && row.expiresAt.getTime() <= Date.now() + REFRESH_AHEAD_MS;
}
