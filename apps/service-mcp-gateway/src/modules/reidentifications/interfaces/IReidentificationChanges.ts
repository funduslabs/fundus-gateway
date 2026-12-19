import type { IReidentificationRow } from "./IReidentificationRow.ts";

/** The columns a decision, a reveal or a closing changes. */
export type IReidentificationChanges = Partial<
  Pick<IReidentificationRow, "status" | "closeReason" | "approvedAt" | "revealedAt" | "closedAt">
>;
