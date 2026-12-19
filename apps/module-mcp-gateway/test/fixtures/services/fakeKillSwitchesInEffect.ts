import type { IKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";

/**
 * The kill switches not yet released.
 * @param state The fake gateway's state.
 * @returns The kill switches in effect.
 */
export function fakeKillSwitchesInEffect(state: IFakeGatewayState): IKillSwitch[] {
  return [...state.killSwitches.values()].filter((killSwitch) => killSwitch.status !== "released");
}
