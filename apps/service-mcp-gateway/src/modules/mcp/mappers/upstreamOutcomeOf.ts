import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import type { UpstreamOutcome } from "@funduslabs/mcp-gateway-upstream";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import { toolResultSchema } from "../schemas/toolResultSchema.ts";

/**
 * What the client gets of an upstream server's answer to a call (ADR 0002
 * §9, ADR 0017 §4.4):
 * - a tool result, `isError` included, unchanged, with `resultType`
 *   `complete` when the server left it out; a result without `content`
 *   (or of an unknown `resultType`) is a malformed answer, `-31005`
 *   `upstream_protocol_error`; an `input_required` result is passed on for
 *   the caller to refuse;
 * - a JSON-RPC error with its code and message, `data.reason`
 *   `upstream_error` like every error of the endpoint; the server's own
 *   `data` is not passed on, since it may hold diagnostics of the target
 *   system. A server that wants a client capability the gateway does not
 *   declare upstream (`-32021`) is an input request the gateway does not
 *   relay: `-31007`.
 */
export function upstreamOutcomeOf(answer: UpstreamOutcome, exposedName: string): McpOutcome {
  if (answer.error !== undefined) {
    if (answer.error.code === mcpErrorCodes.missingRequiredClientCapability)
      return { error: inputRefused(exposedName) };
    return {
      error: { code: answer.error.code, message: answer.error.message, data: { reason: "upstream_error" } },
    };
  }
  const result = { resultType: "complete", ...answer.result };
  if (result.resultType === "input_required") return { result };
  if (!toolResultSchema.safeParse(result).success) {
    return {
      error: {
        code: mcpErrorCodes.upstreamUnavailable,
        message: `The target system of the tool ${exposedName} gave no valid answer; try again later.`,
        data: { reason: "upstream_protocol_error" },
      },
    };
  }
  return { result };
}

/** `-31007`: the tool asked for input the gateway does not pass on yet (ADR 0002 §5.1). */
export function inputRefused(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.inputRefused,
    message: `The tool ${exposedName} asked for further input, which the MCP gateway does not pass on yet.`,
    data: { reason: "input_refused" },
  };
}
