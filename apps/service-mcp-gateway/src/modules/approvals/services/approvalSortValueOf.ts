import type { ApprovalRow } from "../../../interfaces/ApprovalRow.ts";

/** The cursor value of an approval for a sort field of `listApprovals`. */
export function approvalSortValueOf(row: ApprovalRow, field: string): string {
  return field === "createdAt" ? row.createdAt.toISOString() : row.id;
}
