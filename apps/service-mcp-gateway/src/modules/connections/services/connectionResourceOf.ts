import type { IConnectionListRow } from "../interfaces/IConnectionListRow.ts";
import type { IConnectionResource } from "../interfaces/IConnectionResource.ts";

/**
 * Turns a listed connection into its `connections` resource: what it reaches and how it stands, never its tokens.
 *
 * @param row - The connection as `listConnectionRows` reads it.
 * @returns The resource, `active` when the connection is usable and `broken` otherwise.
 */
export function connectionResourceOf(row: IConnectionListRow): IConnectionResource {
  return {
    type: "connections",
    id: row.id,
    attributes: {
      serverName: row.serverName,
      status: row.isUsable ? "active" : "broken",
      connectedAt: row.createdAt.toISOString(),
      lastUsedAt: row.lastUsedAt === null ? null : row.lastUsedAt.toISOString(),
      scopes: row.scopes === null ? null : [...row.scopes],
    },
    relationships: { server: { data: { type: "servers", id: row.serverId } } },
  };
}
