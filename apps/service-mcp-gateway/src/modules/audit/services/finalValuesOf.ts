import type { AuditedCall } from "../interfaces/AuditedCall.ts";
import type { CallDecision } from "../interfaces/CallDecision.ts";
import type { CallEnding } from "../interfaces/CallEnding.ts";

/** The columns of a record's final state: the decision, how the call ended, and when. */
export function finalValuesOf(call: AuditedCall, decision: CallDecision, ending: CallEnding) {
  const finishedAt = new Date();
  return {
    finishedAt,
    decision: decision.decision,
    reason: decision.reason,
    permission: decision.permission ?? null,
    outcome: ending.outcome,
    errorCode: ending.errorCode ?? null,
    upstreamError: ending.upstreamError ?? false,
    durationMs: Math.max(0, finishedAt.getTime() - call.startedAt.getTime()),
    upstreamDurationMs: ending.upstreamDurationMs ?? null,
    responseBytes: ending.responseBytes ?? null,
  };
}
