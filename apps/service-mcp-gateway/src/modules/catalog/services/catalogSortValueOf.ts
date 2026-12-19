import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";

/** The cursor value of a virtual server for a sort field of `listCatalogVirtualServers`. */
export function catalogSortValueOf(row: IVirtualServerRow, field: string): string {
  if (field === "name") return row.name;
  return field === "slug" ? row.slug : row.id;
}
