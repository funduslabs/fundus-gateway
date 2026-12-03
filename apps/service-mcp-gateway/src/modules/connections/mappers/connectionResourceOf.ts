import type { ConnectionListRow } from "../interfaces/ConnectionListRow.ts";
import type { ConnectionResource } from "../interfaces/ConnectionResource.ts";

/** Turns a listed connection into its `connections` resource: what it reaches and how it stands, never its tokens. */
export function connectionResourceOf(row: ConnectionListRow): ConnectionResource {
  return {
    type: "connections",
    id: row.id,
    attributes: {
      serverName: row.serverName,
      status: row.usable ? "active" : "broken",
      connectedAt: row.createdAt.toISOString(),
      lastUsedAt: row.lastUsedAt === null ? null : row.lastUsedAt.toISOString(),
      scopes: row.scopes,
    },
    relationships: { server: { data: { type: "servers", id: row.serverId } } },
  };
}
