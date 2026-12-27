import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IUpstreamOutcome } from "../../../interfaces/IUpstreamOutcome.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import { toolResultSchema } from "../schemas/toolResultSchema.ts";
import { inputRefused } from "./inputRefused.ts";

/**
 * What the client gets of an upstream server's answer to a call:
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
 *
 * @param answer - The upstream server's answer, a result or a JSON-RPC error.
 * @param exposedName - The name the client called the tool by, used in the messages.
 * @returns The result or the error the client gets.
 */
export function upstreamOutcomeOf(answer: IUpstreamOutcome, exposedName: string): IMcpOutcome {
  if (answer.error !== undefined) {
    if (answer.error.code === MCP_ERROR_CODES.missingRequiredClientCapability)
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
        code: MCP_ERROR_CODES.upstreamUnavailable,
        message: `The target system of the tool ${exposedName} gave no valid answer; try again later.`,
        data: { reason: "upstream_protocol_error" },
      },
    };
  }
  return { result };
}
