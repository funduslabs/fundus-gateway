/** How a call ended (ADR 0002 §8.4, ADR 0003 §1). */
export interface CallEnding {
  /** `succeeded`, `failed`, `denied`, `timed_out`, `cancelled`, `abandoned` or `unknown`. */
  readonly outcome: "succeeded" | "failed" | "denied" | "timed_out" | "cancelled" | "abandoned" | "unknown";
  /** The JSON-RPC code the client got, when it got an error. */
  readonly errorCode?: number;
  /** Whether the error or an `isError` result came from the upstream server. */
  readonly upstreamError?: boolean;
  /** Time spent waiting for the upstream server. */
  readonly upstreamDurationMs?: number;
  /** Size of the upstream response. */
  readonly responseBytes?: number;
}
