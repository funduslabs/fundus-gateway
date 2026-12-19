import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/**
 * `-31007`: the tool asked for input the gateway does not pass on yet.
 *
 * @param exposedName - The name the client called the tool by, used in the message.
 * @returns The JSON-RPC error with reason `input_refused`.
 */
export function inputRefused(exposedName: string): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.inputRefused,
    message: `The tool ${exposedName} asked for further input, which the MCP gateway does not pass on yet.`,
    data: { reason: "input_refused" },
  };
}
