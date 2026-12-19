import type { IKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import type { ReactNode } from "react";

/** The kill switch to lift, and the name of what it stops. */
export interface IReleaseButtonProps {
  /** The kill switch the button lifts. */
  readonly killSwitch: IKillSwitch;
  /** The name of the server, tool or person the kill switch stops, shown in the dialog. */
  readonly name: ReactNode;
}
