import type { VirtualServerRow } from "../../virtualServers/interfaces/VirtualServerRow.ts";

/** The cursor value of a virtual server for a sort field of `listCatalogVirtualServers`. */
export function catalogSortValueOf(row: VirtualServerRow, field: string): string {
  if (field === "name") return row.name;
  return field === "slug" ? row.slug : row.id;
}
