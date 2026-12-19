import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/** `-32603`: the gateway failed after the call reached the target system, which may have executed it. */
export function mayHaveRun(): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.internalError,
    message:
      "The MCP gateway failed after the call reached the target system, which may have executed it; check the target system before you repeat it.",
    data: { reason: "internal_error" },
  };
}
