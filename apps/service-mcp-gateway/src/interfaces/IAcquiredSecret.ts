/** A resolved secret for one upstream operation, and how to let go of it once the operation is over. */
export interface IAcquiredSecret {
  /** The value. Never log, store or answer it. */
  readonly value: string;
  /** Revokes a dynamic secret's lease; does nothing for a stored secret. Never throws; safe to call twice. */
  readonly release: () => Promise<void>;
}
