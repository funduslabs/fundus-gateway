import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/**
 * `-32603`: the call could not be recorded. Before any
 * upstream request nothing ran; after one, the call may have run.
 */
export function notRecorded(mayHaveRun: boolean): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.internalError,
    message: mayHaveRun
      ? "The MCP gateway could not record the call, which may have been executed; check the target system before you repeat it."
      : "The MCP gateway could not record the call, so it was not executed; try again later.",
    data: { reason: "not_recorded" },
  };
}
