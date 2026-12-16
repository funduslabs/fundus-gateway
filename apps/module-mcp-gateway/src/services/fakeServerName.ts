import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";

/**
 * The current name of a server, `null` for a removed one.
 * @param state The fake gateway's state.
 * @param id The server's id.
 * @returns Its name, or `null`.
 */
export function fakeServerName(state: IFakeGatewayState, id: string): string | null {
  return state.servers.get(id)?.name ?? null;
}
