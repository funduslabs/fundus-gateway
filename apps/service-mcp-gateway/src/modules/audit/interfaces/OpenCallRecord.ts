import type { AuditedCall } from "./AuditedCall.ts";
import type { CallDecision } from "./CallDecision.ts";
import type { CallPrincipal } from "./CallPrincipal.ts";

/** An `in_flight` record, written before the first upstream request (ADR 0002 §8.1). */
export interface OpenCallRecord {
  /** `aud_…`. */
  readonly id: string;
  /** Who, as written. */
  readonly principal: CallPrincipal;
  /** The call, as written. */
  readonly call: AuditedCall;
  /** The decision it was admitted under. */
  readonly decision: CallDecision;
}
