import type { IReidentificationDecision } from "./IReidentificationDecision.ts";

/** The state of the decision whose dialog is shown. */
export interface IReidentificationDecideDialogProps {
  /** The state of the decision. */
  readonly decision: IReidentificationDecision;
}
