/** The kill switch to lift, why, and what to do once it is lifted. */
export interface IUseReleaseKillSwitchArgs {
  /** The id of the kill switch to lift. */
  readonly killSwitchId: string;
  /** The reason as entered; it is trimmed. */
  readonly reason: string;
  /** Called once the gateway took the release. */
  readonly onReleased: () => void;
}
