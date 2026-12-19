import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/** `-32602`: the virtual server selects no tool of that name. */
export function unknownTool(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.invalidParams,
    message: `Unknown tool: ${exposedName}.`,
    data: { reason: "unknown_tool" },
  };
}
