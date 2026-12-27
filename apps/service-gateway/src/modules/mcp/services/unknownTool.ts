import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/**
 * `-32602`: the virtual server selects no tool of that name.
 *
 * @param exposedName - The name the client called, used in the message.
 * @returns The JSON-RPC error with reason `unknown_tool`.
 */
export function unknownTool(exposedName: string): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.invalidParams,
    message: `Unknown tool: ${exposedName}.`,
    data: { reason: "unknown_tool" },
  };
}
