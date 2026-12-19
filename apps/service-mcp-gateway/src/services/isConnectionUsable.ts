import type { IConnectionRow } from "../interfaces/IConnectionRow.ts";
import type { IConnectionServer } from "../interfaces/IConnectionServer.ts";
import type { IConnectionTarget } from "../interfaces/IConnectionTarget.ts";

/**
 * Whether a connection's grant may be used: only for the URL, issuer and client it was made for.
 *
 * @param row - The connection's row.
 * @param server - The server as it is now.
 * @param target - The server's target system as the gateway found it.
 * @returns Whether the grant was made for the server's URL and the target's issuer and client.
 */
export function isConnectionUsable(
  row: IConnectionRow,
  server: IConnectionServer,
  target: IConnectionTarget,
): boolean {
  return (
    row.serverUrl === server.url &&
    row.issuer === target.target.issuer &&
    row.clientId === target.client.clientId
  );
}
