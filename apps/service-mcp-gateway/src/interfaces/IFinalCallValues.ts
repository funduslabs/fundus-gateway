import type { IAuditReason } from "./IAuditReason.ts";
import type { ICallDecision } from "./ICallDecision.ts";
import type { ICallEnding } from "./ICallEnding.ts";

/** The columns of an audit record's final state: the decision, how the call ended, and when. */
export interface IFinalCallValues {
  /** When the call ended, taken when the values are made. */
  readonly finishedAt: Date;
  /** `allowed`, `observed` or `denied`. */
  readonly decision: ICallDecision["decision"];
  /** `granted`, or the refusal. */
  readonly reason: IAuditReason;
  /** The per-object permission the decision rests on, `null` when none. */
  readonly permission: string | null;
  /** How the call ended. */
  readonly outcome: ICallEnding["outcome"];
  /** The JSON-RPC code the client got, `null` without an error. */
  readonly errorCode: number | null;
  /** Whether the error or an `isError` result came from the upstream server. */
  readonly upstreamError: boolean; // oxlint-disable-line fundus/names -- database column, renamed with the wire names (FUN-262)
  /** Wall time from the call's start to `finishedAt`, never negative. */
  readonly durationMs: number;
  /** Time spent waiting for the upstream server, `null` when it was not asked. */
  readonly upstreamDurationMs: number | null;
  /** Size of the upstream response, `null` when there was none. */
  readonly responseBytes: number | null;
}
