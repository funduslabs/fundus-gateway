import type { ReidentificationRow } from "./ReidentificationRow.ts";

/** The columns a decision, a reveal or a closing changes. */
export type ReidentificationChanges = Partial<
  Pick<ReidentificationRow, "status" | "closeReason" | "approvedAt" | "revealedAt" | "closedAt">
>;
