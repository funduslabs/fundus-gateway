import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { IConnectionServer } from "../../../interfaces/IConnectionServer.ts";

/**
 * What a grant is made for: the server's URL and its OAuth configuration.
 *
 * @param server - The server's row.
 * @returns The server's identity for a connection.
 */
export function connectionServerOf(server: IServerRow): IConnectionServer {
  return { id: server.id, url: server.url, configuredAt: server.credentialUpdatedAt };
}
