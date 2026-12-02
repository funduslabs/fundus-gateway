/** Limits of one upstream request (one round of a call), ADR 0002 §7.1. */
export interface UpstreamLimits {
  /** How long the request may take until its answer is complete. */
  readonly timeoutMs: number;
  /** Most bytes of the answer, counted as received and as decoded. */
  readonly maxResponseBytes: number;
}
