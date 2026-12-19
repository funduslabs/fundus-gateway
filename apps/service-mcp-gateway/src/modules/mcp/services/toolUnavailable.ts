import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/**
 * `-32602`: a selected tool its server no longer lists, or that moved to another server.
 *
 * @param exposedName - The name the client called the tool by, used in the message.
 * @returns The JSON-RPC error with reason `tool_unavailable`.
 */
export function toolUnavailable(exposedName: string): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.invalidParams,
    message: `The tool ${exposedName} is no longer offered by its server; ask the owner of the virtual server to remove it.`,
    data: { reason: "tool_unavailable" },
  };
}
