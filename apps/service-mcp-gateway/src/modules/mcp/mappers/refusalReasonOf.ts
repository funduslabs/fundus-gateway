import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { ToolCallDecision } from "../interfaces/ToolCallDecision.ts";

/** The audit reasons (ADR 0003 §2) of the gateway's refusals of a known tool, by their `data.reason`. */
const REASONS: Readonly<Record<string, ToolCallDecision["reason"]>> = {
  stopped: "stopped",
  permission_missing: "permission_missing",
  awaiting_approval: "awaiting_approval",
  server_unchecked: "server_unchecked",
  input_refused: "input_refused",
  unknown_tool: "invalid_request",
  tool_unavailable: "invalid_request",
};

/**
 * The audit reason of an error, when it is the gateway refusing the call
 * (ADR 0003 §2); `undefined` for any other error, such as one of the
 * upstream server, which leaves the decision as it was.
 */
export function refusalReasonOf(error: JsonRpcErrorObject): ToolCallDecision["reason"] | undefined {
  const reason = error.data?.["reason"];
  return typeof reason === "string" && Object.hasOwn(REASONS, reason) ? REASONS[reason] : undefined;
}
