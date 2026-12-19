import type { IApprovalRow } from "../../../interfaces/IApprovalRow.ts";
import type { IReidentificationRow } from "./IReidentificationRow.ts";

/** A re-identification with its approval request and, while open, its deadline. */
export interface IReidentificationView {
  /** The re-identification. */
  readonly reidentification: IReidentificationRow;
  /** Its approval request: reason, decision and comment. */
  readonly approval: IApprovalRow;
  /** When it is closed unless something happens first; `null` once final. */
  readonly dueAt: Date | null;
}
