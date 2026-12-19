import type { ServerRow } from "../../../interfaces/ServerRow.ts";

/** The cursor value of a server for a sort field of `listServers`. */
export function serverSortValueOf(row: ServerRow, field: string): string {
  if (field === "createdAt") return row.createdAt.toISOString();
  return field === "name" ? row.name : row.id;
}
