import type { IApprovalRow } from "./IApprovalRow.ts";

/** The columns a decision or a withdrawal changes. */
export type IApprovalChanges = Pick<
  IApprovalRow,
  "status" | "decisions" | "closedAt" | "closedByType" | "closedById" | "withdrawalReason"
>;
