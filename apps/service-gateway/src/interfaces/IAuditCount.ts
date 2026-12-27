/** The calls of one group of audit records and their distinct callers. */
export interface IAuditCount {
  /** Calls. */
  readonly calls: number;
  /** Distinct callers: pseudonyms and service accounts. */
  readonly people: number;
}
