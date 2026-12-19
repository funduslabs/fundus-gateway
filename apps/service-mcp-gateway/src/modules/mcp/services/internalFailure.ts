import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/** `-32603`: the gateway failed the call before forwarding it; nothing ran. */
export function internalFailure(): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.internalError,
    message: "The MCP gateway failed to handle the call, which was not executed; try again later.",
    data: { reason: "internal_error" },
  };
}
