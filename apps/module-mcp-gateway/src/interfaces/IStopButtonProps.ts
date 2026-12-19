import type { IKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import type { IStopTarget } from "./IStopTarget.ts";

/** What the button stops, and the kill switch that stops it now. */
export interface IStopButtonProps {
  /** The server, tool or person the button stops. */
  readonly target: IStopTarget;
  /** The kill switch that stops the target now; then the button lifts it instead. */
  readonly inEffect?: IKillSwitch | undefined;
}
