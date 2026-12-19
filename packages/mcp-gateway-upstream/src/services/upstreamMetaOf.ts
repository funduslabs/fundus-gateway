import type { IClientInfo } from "../interfaces/IClientInfo.ts";
import type { IToolCall } from "../interfaces/IToolCall.ts";
import { PROTOCOL_VERSION } from "../constants/PROTOCOL_VERSION.ts";

/**
 * The `_meta` of a request: the protocol version, the gateway's `clientInfo`, the client's capabilities
 * and the call's progress token.
 *
 * @param clientInfo - The gateway's `clientInfo`.
 * @param call - The tool call, for `tools/call`.
 * @returns The `_meta` of the request's `params`.
 */
export function upstreamMetaOf(clientInfo: IClientInfo, call?: IToolCall): Record<string, unknown> {
  return {
    "io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
    "io.modelcontextprotocol/clientInfo": { name: clientInfo.name, version: clientInfo.version },
    "io.modelcontextprotocol/clientCapabilities": call?.clientCapabilities ?? {},
    ...(call?.progressToken === undefined ? {} : { progressToken: call.progressToken }),
  };
}
