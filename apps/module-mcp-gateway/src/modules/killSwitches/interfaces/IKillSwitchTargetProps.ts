import type { IKillSwitch } from "@fundusstack/mcp-gateway-sdk";

/** The kill switch whose target is named. */
export interface IKillSwitchTargetProps {
  /** The kill switch. */
  readonly killSwitch: IKillSwitch;
}
