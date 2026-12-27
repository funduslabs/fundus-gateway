import type { IApprovalRow } from "../../../interfaces/IApprovalRow.ts";

/**
 * The cursor value of an approval for a sort field of `listApprovals`.
 *
 * @param row - The approval request.
 * @param field - The sort field; anything but `createdAt` sorts by ID.
 * @returns The creation time as an ISO 8601 string for `createdAt`, otherwise the approval's ID.
 */
export function approvalSortValueOf(row: IApprovalRow, field: string): string {
  return field === "createdAt" ? row.createdAt.toISOString() : row.id;
}
