import type { Server, ServerCredentials } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";

/**
 * The credentials of a server: those configured, or none in its mode.
 * @param state The fake gateway's state.
 * @param server The server.
 * @returns Its credentials.
 */
export function fakeCredentialsOf(state: IFakeGatewayState, server: Server): ServerCredentials {
  return (
    state.credentials.get(server.id) ?? {
      id: server.id,
      mode: server.credentialMode,
      reference: null,
      secretStored: false,
      injection: null,
      headerName: null,
      oauth: null,
      updatedAt: null,
    }
  );
}
