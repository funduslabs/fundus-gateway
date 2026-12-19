import type { GrantRow } from "../../../interfaces/GrantRow.ts";

/** The cursor value of a grant for a sort field of `listPermissions`. */
export function permissionSortValueOf(row: GrantRow, field: string): string {
  return field === "createdAt" ? row.createdAt.toISOString() : row.id;
}
