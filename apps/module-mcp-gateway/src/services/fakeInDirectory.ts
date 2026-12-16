import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";

/**
 * Whether the platform's directory knows the user, team or service account.
 * @param state The fake gateway's state.
 * @param id The id of the user, team or service account.
 * @returns Whether the directory has it.
 */
export function fakeInDirectory(state: IFakeGatewayState, id: string): boolean {
  return state.fixtures.directory.some((entry) => entry.id === id);
}
