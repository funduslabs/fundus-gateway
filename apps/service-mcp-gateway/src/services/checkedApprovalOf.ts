import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalCheckOf } from "./approvalCheckOf.ts";

/**
 * A stored request with its definitions checked. Requests are checked when they are opened; a pending one from
 * before the gateway checked definitions is checked now, so it cannot be approved unchecked either.
 *
 * @param row - The stored approval request.
 * @returns The row, with the findings, policy and warnings of the check when it was still missing on a pending one.
 */
export function checkedApprovalOf(row: IApprovalRow): IApprovalRow {
  return row.findings === null && row.status === "pending" ? { ...row, ...approvalCheckOf(row) } : row;
}
