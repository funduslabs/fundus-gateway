import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/**
 * `-31005`: an answer nested too deep to pass on, like any malformed answer.
 *
 * @param exposedName - The name the client called the tool by, used in the message.
 * @returns The JSON-RPC error with reason `upstream_protocol_error`.
 */
export function unusableAnswer(exposedName: string): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.upstreamUnavailable,
    message: `The target system of the tool ${exposedName} gave no valid answer; try again later.`,
    data: { reason: "upstream_protocol_error" },
  };
}
