/** The confirmation of a reveal: whether it is open, and the reveal it confirms. */
export interface IReidentificationRevealDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Opens or closes the dialog. */
  readonly setOpen: (open: boolean) => void;
  /** Whether the reveal runs; the dialog stays as it is meanwhile. */
  readonly pending: boolean;
  /** Reveals the identity. */
  readonly reveal: () => Promise<void>;
}
