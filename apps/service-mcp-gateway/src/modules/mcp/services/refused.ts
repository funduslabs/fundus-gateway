import type { ToolCallDecision } from "../interfaces/ToolCallDecision.ts";

/**
 * The audit decision of a call the authorisation let through and a later
 * step refused: `denied` with that step's reason, whatever the
 * authorisation decided.
 */
export function refused(decision: ToolCallDecision, reason: ToolCallDecision["reason"]): ToolCallDecision {
  return { ...decision, decision: "denied", reason };
}
