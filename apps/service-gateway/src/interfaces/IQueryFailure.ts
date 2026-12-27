/** What of a failed query may be kept: its code and, for a key, the constraint. */
export interface IQueryFailure {
  /** The SQLSTATE of PostgreSQL or the driver's error code, such as `23505` or `ECONNRESET`. */
  readonly code?: string;
  /** The violated constraint, under the driver's name for it, which `isUniqueViolation` reads. */
  readonly constraint_name?: string;
}
