import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/** `-31005`: an answer nested too deep to pass on, like any malformed answer. */
export function unusableAnswer(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.upstreamUnavailable,
    message: `The target system of the tool ${exposedName} gave no valid answer; try again later.`,
    data: { reason: "upstream_protocol_error" },
  };
}
