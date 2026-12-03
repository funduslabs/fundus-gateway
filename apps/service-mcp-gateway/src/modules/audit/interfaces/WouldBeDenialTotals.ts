/** The would-be denials of a time range over all groups (ADR 0026 §3). */
export interface WouldBeDenialTotals {
  /** Calls admitted in observe mode that enforcement would have refused. */
  readonly calls: number;
  /** Distinct callers: pseudonyms and service accounts. */
  readonly people: number;
  /** Distinct tools. */
  readonly tools: number;
  /** Distinct servers. */
  readonly servers: number;
}
