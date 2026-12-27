import type { IAuditedCall } from "./IAuditedCall.ts";
import type { ICallDecision } from "./ICallDecision.ts";
import type { ICallPrincipal } from "./ICallPrincipal.ts";

/** An `in_flight` record, written before the first upstream request. */
export interface IOpenCallRecord {
  /** UUIDv7. */
  readonly id: string;
  /** Who, as written. */
  readonly principal: ICallPrincipal;
  /** The call, as written. */
  readonly call: IAuditedCall;
  /** The decision it was admitted under. */
  readonly decision: ICallDecision;
}
