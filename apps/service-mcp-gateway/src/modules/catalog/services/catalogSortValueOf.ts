import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";

/**
 * The cursor value of a virtual server for a sort field of `listCatalogVirtualServers`.
 *
 * @param row - The virtual server.
 * @param field - The sort field; anything but `name` and `slug` sorts by ID.
 * @returns The virtual server's name, slug or ID, as the field asks.
 */
export function catalogSortValueOf(row: IVirtualServerRow, field: string): string {
  if (field === "name") return row.name;
  return field === "slug" ? row.slug : row.id;
}
