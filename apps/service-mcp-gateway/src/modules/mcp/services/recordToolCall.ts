import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { type AuditedCall, recordCall } from "../../audit/index.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallDecision } from "../interfaces/ToolCallDecision.ts";
import { callEndingOf } from "../mappers/callEndingOf.ts";

/**
 * The audit step of a call that ends before any upstream request (ADR 0017
 * §2, ADR 0002 §8.2): its final record and its one event in one
 * transaction, before the outcome reaches the client. `decision` is the
 * authorisation's (`authorizeToolCall`), turned `denied` by a later step
 * that refused the call; a `denied` call ends `denied` with the error's
 * code (`mcp_gateway.tool_denied`), any other is a failure of the gateway
 * under its decision (`mcp_gateway.tool_called`, `failed`). When the call
 * cannot be recorded, also for a user who was erased (ADR 0003 §2.1), the
 * client gets `-32603` instead, and nothing ran.
 */
export async function recordToolCall(
  context: McpRequestContext,
  input: {
    readonly call: AuditedCall;
    readonly decision: ToolCallDecision;
    readonly error: JsonRpcErrorObject;
  },
): Promise<{ readonly error: JsonRpcErrorObject }> {
  const { call, decision, error } = input;
  try {
    await recordCall(context, {
      call,
      decision,
      ending:
        decision.decision === "denied"
          ? { outcome: "denied", errorCode: error.code }
          : callEndingOf({ error }),
    });
  } catch (cause) {
    context.logger.error("tool call not recorded", { reason: reasonOf(cause) });
    return { error: notRecorded(false) };
  }
  return { error };
}

/**
 * `-32603`: the call could not be recorded (ADR 0002 §9). Before any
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

/** The code of an error, for the log: never its message, which may name the user. */
export function reasonOf(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return error instanceof Error ? error.name : "unknown";
}
