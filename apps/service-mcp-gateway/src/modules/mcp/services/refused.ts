import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";

/**
 * The audit decision of a call the authorisation let through and a later
 * step refused: `denied` with that step's reason, whatever the
 * authorisation decided.
 */
export function refused(decision: IToolCallDecision, reason: IToolCallDecision["reason"]): IToolCallDecision {
  return { ...decision, decision: "denied", reason };
}
