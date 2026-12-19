import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/** `-32603`: the gateway failed after the call reached the target system, which may have executed it. */
export function mayHaveRun(): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.internalError,
    message:
      "The MCP gateway failed after the call reached the target system, which may have executed it; check the target system before you repeat it.",
    data: { reason: "internal_error" },
  };
}
