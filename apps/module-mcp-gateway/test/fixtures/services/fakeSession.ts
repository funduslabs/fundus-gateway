import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";

/**
 * The user the gateway answers as.
 * @param state The fake gateway's state.
 * @returns The caller as a principal reference.
 */
export function fakeSession(state: IFakeGatewayState) {
  return { type: "user" as const, id: state.caller };
}
