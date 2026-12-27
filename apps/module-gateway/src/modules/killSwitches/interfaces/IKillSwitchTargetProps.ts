import type { IKillSwitch } from "@fundusstack/gateway-sdk";

/** The kill switch whose target is named. */
export interface IKillSwitchTargetProps {
  /** The kill switch. */
  readonly killSwitch: IKillSwitch;
}
