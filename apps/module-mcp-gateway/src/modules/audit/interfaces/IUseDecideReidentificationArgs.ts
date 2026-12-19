/** The request to decide and what to do once it is decided. */
export interface IUseDecideReidentificationArgs {
  /** The re-identification request. */
  readonly reidentificationId: string;
  /** Called once the gateway took the decision. */
  readonly onDecided: () => void;
}
