/** The state of a dialog that asks for a reason: whether it is open, the reason, and whether it was submitted. */
export interface IReasonDialog {
  /** Whether the dialog is open. */
  readonly isOpen: boolean;
  /** Opens or closes the dialog. */
  readonly setIsOpen: (isOpen: boolean) => void;
  /** The reason as entered. */
  readonly reason: string;
  /** Changes the reason. */
  readonly setReason: (reason: string) => void;
  /** Whether the form was submitted; only then is an empty reason an error. */
  readonly isSubmitted: boolean;
  /** Marks the form as submitted, or not. */
  readonly setIsSubmitted: (isSubmitted: boolean) => void;
}
