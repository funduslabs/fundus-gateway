import type { IAuditedCall } from "../interfaces/IAuditedCall.ts";
import type { ICallDecision } from "../interfaces/ICallDecision.ts";
import type { ICallEnding } from "../interfaces/ICallEnding.ts";
import type { IFinalCallValues } from "../interfaces/IFinalCallValues.ts";

/** The columns of a record's final state: the decision, how the call ended, and when. */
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
