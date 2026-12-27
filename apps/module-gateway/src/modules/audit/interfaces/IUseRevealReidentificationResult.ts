/** A reveal: whether it runs, its refusal, and the function that starts it. */
export interface IUseRevealReidentificationResult {
  /** Whether a reveal runs; the confirmation stays as it is meanwhile. */
  readonly isPending: boolean;
  /** The refusal of the last reveal, `undefined` while none failed. */
  readonly error: unknown;
  /** Reveals the identity. */
  readonly reveal: () => Promise<void>;
}
