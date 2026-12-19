import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";

/** The cursor value of a virtual server for a sort field of `listVirtualServers`. */
export function virtualServerSortValueOf(row: IVirtualServerRow, field: string): string {
  if (field === "createdAt") return row.createdAt.toISOString();
  return field === "name" ? row.name : row.id;
}
