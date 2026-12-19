import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/**
 * `-32603`: the call could not be recorded. Before any
 * upstream request nothing ran; after one, the call may have run.
 *
 * @param canHaveRun - Whether the upstream request was already sent.
 * @returns The JSON-RPC error with reason `not_recorded` and the message that fits.
 */
export function notRecorded(canHaveRun: boolean): IJsonRpcErrorObject {
  return {
    code: MCP_ERROR_CODES.internalError,
    message: canHaveRun
      ? "The MCP gateway could not record the call, which may have been executed; check the target system before you repeat it."
      : "The MCP gateway could not record the call, so it was not executed; try again later.",
    data: { reason: "not_recorded" },
  };
}
