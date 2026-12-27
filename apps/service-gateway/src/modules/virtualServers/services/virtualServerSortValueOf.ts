import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";

/**
 * The cursor value of a virtual server for a sort field of `listVirtualServers`.
 *
 * @param row - The virtual server on the page's edge.
 * @param field - The sort field: `createdAt`, `name`, or any other for the virtual server's ID.
 * @returns The creation time as an ISO 8601 string, the name, or the ID, by the field.
 */
export function virtualServerSortValueOf(row: IVirtualServerRow, field: string): string {
  if (field === "createdAt") return row.createdAt.toISOString();
  return field === "name" ? row.name : row.id;
}
