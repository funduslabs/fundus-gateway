import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";

/** The audit reasons of the gateway's refusals of a known tool, by their `data.reason`. */
const REASONS: Readonly<Record<string, IToolCallDecision["reason"]>> = {
  stopped: "stopped",
  permission_missing: "permission_missing",
  awaiting_approval: "awaiting_approval",
  server_unchecked: "server_unchecked",
  input_refused: "input_refused",
  unknown_tool: "invalid_request",
  tool_unavailable: "invalid_request",
};

/**
 * The audit reason of an error, when it is the gateway refusing the call; `undefined` for any other error, such as one of the
 * upstream server, which leaves the decision as it was.
 *
 * @param error - The JSON-RPC error, whose `data.reason` is looked up.
 * @returns The audit reason, or undefined when the gateway did not refuse the call.
 */
export function refusalReasonOf(error: IJsonRpcErrorObject): IToolCallDecision["reason"] | undefined {
  const reason = error.data?.["reason"];
  return typeof reason === "string" && Object.hasOwn(REASONS, reason) ? REASONS[reason] : undefined;
}
