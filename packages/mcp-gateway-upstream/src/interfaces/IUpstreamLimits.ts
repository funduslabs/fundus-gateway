/** Limits of one upstream request (one round of a call). */
export interface IUpstreamLimits {
  /** How long the request may take until its answer is complete. */
  readonly timeoutMs: number;
  /** Most bytes of the answer, decoded. */
  readonly maxResponseBytes: number;
}
