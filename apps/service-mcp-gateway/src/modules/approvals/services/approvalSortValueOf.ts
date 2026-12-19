import type { IApprovalRow } from "../../../interfaces/IApprovalRow.ts";

/** The cursor value of an approval for a sort field of `listApprovals`. */
export function approvalSortValueOf(row: IApprovalRow, field: string): string {
  return field === "createdAt" ? row.createdAt.toISOString() : row.id;
}
