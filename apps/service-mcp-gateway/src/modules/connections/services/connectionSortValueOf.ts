import type { IConnectionListRow } from "../interfaces/IConnectionListRow.ts";

/**
 * The cursor value of a connection for a sort field of `listConnections`.
 *
 * @param row - The connection to take the value from.
 * @param field - The sort field; `connectedAt`, otherwise the ID is used.
 * @returns The time of connecting as an ISO timestamp for `connectedAt`, otherwise the connection's ID.
 */
export function connectionSortValueOf(row: IConnectionListRow, field: string): string {
  return field === "connectedAt" ? row.createdAt.toISOString() : row.id;
}
