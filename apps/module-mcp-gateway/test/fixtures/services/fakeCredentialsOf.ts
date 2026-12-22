import type { IServer, IServerCredentials } from "@fundusstack/mcp-gateway-sdk";
import { noCredentials } from "../constants/noCredentials.ts";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";

/**
 * The credentials of a server: those configured, or none in its mode.
 * @param state The fake gateway's state.
 * @param server The server.
 * @returns Its credentials.
 */
export function fakeCredentialsOf(state: IFakeGatewayState, server: IServer): IServerCredentials {
  return (
    state.credentials.get(server.id) ?? {
      id: server.id,
      mode: server.credentialMode,
      ...noCredentials,
    }
  );
}
