/** A time range of audit records, `[from, to)` on `startedAt`. */
export interface AuditTimeRange {
  /** Start of the range, inclusive. */
  readonly from: Date;
  /** End of the range, exclusive. */
  readonly to: Date;
}
