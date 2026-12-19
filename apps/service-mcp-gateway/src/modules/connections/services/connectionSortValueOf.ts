import type { IConnectionListRow } from "../interfaces/IConnectionListRow.ts";

/** The cursor value of a connection for a sort field of `listConnections`. */
export function connectionSortValueOf(row: IConnectionListRow, field: string): string {
  return field === "connectedAt" ? row.createdAt.toISOString() : row.id;
}
