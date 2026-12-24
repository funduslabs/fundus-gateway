/** Counts the transactions of a pool that got no connection within `database.connectionTimeout`. */
export interface IConnectionTimeouts {
  /** Counts one more. */
  add(): void;
  /**
   * How many there were since the start, for the metric.
   * @returns The number.
   */
  count(): number;
}
