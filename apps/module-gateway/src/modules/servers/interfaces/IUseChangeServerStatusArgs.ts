/** Why the status changes and what to do once it changed. */
export interface IUseChangeServerStatusArgs {
  /** The reason as entered; it is trimmed. */
  readonly reason: string;
  /** Called once the gateway took the change. */
  readonly onChanged: () => void;
}
