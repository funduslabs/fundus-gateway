import type { IAuditedCall } from "../interfaces/IAuditedCall.ts";
import type { ICallDecision } from "../interfaces/ICallDecision.ts";
import type { ICallEnding } from "../interfaces/ICallEnding.ts";
import type { IFinalCallValues } from "../interfaces/IFinalCallValues.ts";

/**
 * The columns of a record's final state: the decision, how the call ended, and when.
 *
 * @param call - The audited call, whose start the duration counts from.
 * @param decision - The decision on the call, its reason and the permission it needed.
 * @param ending - How the call ended: outcome, error code, upstream duration and response size.
 * @returns The columns, finished now, with `null` for what the ending does not name.
 */
export function finalValuesOf(
  call: IAuditedCall,
  decision: ICallDecision,
  ending: ICallEnding,
): IFinalCallValues {
  const finishedAt = new Date();
  return {
    finishedAt,
    decision: decision.decision,
    reason: decision.reason,
    permission: decision.permission ?? null,
    outcome: ending.outcome,
    errorCode: ending.errorCode ?? null,
    isUpstreamError: ending.isUpstreamError ?? false,
    durationMs: Math.max(0, finishedAt.getTime() - call.startedAt.getTime()),
    upstreamDurationMs: ending.upstreamDurationMs ?? null,
    responseBytes: ending.responseBytes ?? null,
  };
}
