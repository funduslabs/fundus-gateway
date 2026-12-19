import type { ApprovalRow } from "../../approvals/interfaces/ApprovalRow.ts";
import type { ReidentificationRow } from "./ReidentificationRow.ts";

/** A re-identification with its approval request and, while open, its deadline. */
export interface ReidentificationView {
  /** The re-identification. */
  readonly reidentification: ReidentificationRow;
  /** Its approval request: reason, decision and comment. */
  readonly approval: ApprovalRow;
  /** When it is closed unless something happens first; `null` once final. */
  readonly dueAt: Date | null;
}
