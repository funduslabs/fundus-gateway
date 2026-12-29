/** A confirmation of a change, and what it was opened for. */
export interface IConfirmation<TTarget> {
  /** Whether it is open; false already while its dialog closes. */
  readonly isOpen: boolean;
  /** What it was opened for last, at the version of that moment. */
  readonly target: TTarget;
  /** Opens it for what is current now. */
  readonly open: () => void;
  /** Closes it. */
  readonly close: () => void;
}
