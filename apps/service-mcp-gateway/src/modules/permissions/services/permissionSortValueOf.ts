import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";

/**
 * The cursor value of a grant for a sort field of `listPermissions`.
 *
 * @param row - The grant on the page's edge.
 * @param field - The sort field: `createdAt`, or any other for the grant's ID.
 * @returns The creation time as an ISO 8601 string for `createdAt`, otherwise the grant's ID.
 */
export function permissionSortValueOf(row: IGrantRow, field: string): string {
  return field === "createdAt" ? row.createdAt.toISOString() : row.id;
}
