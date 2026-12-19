import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";

/** The cursor value of a grant for a sort field of `listPermissions`. */
export function permissionSortValueOf(row: IGrantRow, field: string): string {
  return field === "createdAt" ? row.createdAt.toISOString() : row.id;
}
