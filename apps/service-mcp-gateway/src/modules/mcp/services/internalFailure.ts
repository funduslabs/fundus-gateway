import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/** `-32603`: the gateway failed the call before forwarding it; nothing ran. */
export function internalFailure(): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.internalError,
    message: "The MCP gateway failed to handle the call, which was not executed; try again later.",
    data: { reason: "internal_error" },
  };
}
