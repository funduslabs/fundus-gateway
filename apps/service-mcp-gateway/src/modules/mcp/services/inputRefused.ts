import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/** `-31007`: the tool asked for input the gateway does not pass on yet. */
export function inputRefused(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.inputRefused,
    message: `The tool ${exposedName} asked for further input, which the MCP gateway does not pass on yet.`,
    data: { reason: "input_refused" },
  };
}
