/** The confirmation of a reveal: whether it is open, and the reveal it confirms. */
export interface IReidentificationRevealDialogProps {
  /** Whether the dialog is open. */
  readonly isOpen: boolean;
  /** Opens or closes the dialog. */
  readonly setIsOpen: (isOpen: boolean) => void;
  /** Whether the reveal runs; the dialog stays as it is meanwhile. */
  readonly isPending: boolean;
  /** Reveals the identity. */
  readonly reveal: () => Promise<void>;
}
