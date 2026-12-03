import type { ConnectionListRow } from "../interfaces/ConnectionListRow.ts";

/** The cursor value of a connection for a sort field of `listConnections`. */
export function connectionSortValueOf(row: ConnectionListRow, field: string): string {
  return field === "connectedAt" ? row.createdAt.toISOString() : row.id;
}
