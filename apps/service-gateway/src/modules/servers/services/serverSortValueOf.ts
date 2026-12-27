import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/**
 * The cursor value of a server for a sort field of `listServers`.
 *
 * @param row - The server's row.
 * @param field - The sort field: `createdAt`, `name`, or any other for the ID.
 * @returns The creation time as an ISO 8601 string, the name, or the ID.
 */
export function serverSortValueOf(row: IServerRow, field: string): string {
  if (field === "createdAt") return row.createdAt.toISOString();
  return field === "name" ? row.name : row.id;
}
