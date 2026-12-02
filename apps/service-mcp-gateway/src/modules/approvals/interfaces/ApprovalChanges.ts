import type { ApprovalRow } from "./ApprovalRow.ts";

/** The columns a decision or a withdrawal changes. */
export type ApprovalChanges = Pick<
  ApprovalRow,
  "status" | "decisions" | "closedAt" | "closedByType" | "closedById" | "withdrawalReason"
>;
