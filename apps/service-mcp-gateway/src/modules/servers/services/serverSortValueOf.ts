import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/** The cursor value of a server for a sort field of `listServers`. */
export function serverSortValueOf(row: IServerRow, field: string): string {
  if (field === "createdAt") return row.createdAt.toISOString();
  return field === "name" ? row.name : row.id;
}
