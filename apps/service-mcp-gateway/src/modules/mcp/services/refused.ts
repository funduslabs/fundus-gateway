import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";

/**
 * The audit decision of a call the authorisation let through and a later
 * step refused: `denied` with that step's reason, whatever the
 * authorisation decided.
 *
 * @param decision - The authorisation's decision, whose permission is kept.
 * @param reason - The reason of the step that refused the call.
 * @returns The decision as `denied` with `reason`.
 */
export function refused(decision: IToolCallDecision, reason: IToolCallDecision["reason"]): IToolCallDecision {
  return { ...decision, decision: "denied", reason };
}
