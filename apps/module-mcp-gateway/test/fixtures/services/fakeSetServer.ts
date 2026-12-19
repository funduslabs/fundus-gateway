import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeBump } from "./fakeBump.ts";
import { fakeNow } from "./fakeNow.ts";

/**
 * Stores a changed server, updated now, with a new version.
 * @param state The fake gateway's state.
 * @param server The changed server.
 */
export function fakeSetServer(state: IFakeGatewayState, server: IServer): void {
  state.servers.set(server.id, { ...server, updatedAt: fakeNow() });
  fakeBump(state, server.id);
}
