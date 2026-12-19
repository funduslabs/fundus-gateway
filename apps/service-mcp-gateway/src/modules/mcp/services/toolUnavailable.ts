import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/** `-32602`: a selected tool its server no longer lists, or that moved to another server. */
export function toolUnavailable(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.invalidParams,
    message: `The tool ${exposedName} is no longer offered by its server; ask the owner of the virtual server to remove it.`,
    data: { reason: "tool_unavailable" },
  };
}
