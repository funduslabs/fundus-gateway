/** PostgreSQL's SQLSTATE of a violated foreign key. */
const FOREIGN_KEY_VIOLATION = "23503";

/**
 * Whether an error of a query (or its cause, as Drizzle wraps driver
 * errors) is a violated foreign key: the referenced row is gone.
 *
 * @param error - The error a query threw.
 * @returns True if the error or one of its causes has SQLSTATE `23503`.
 */
export function isForeignKeyViolation(error: unknown): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current && current.code === FOREIGN_KEY_VIOLATION) return true;
  }
  return false;
}
