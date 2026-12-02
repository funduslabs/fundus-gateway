/** PostgreSQL's SQLSTATE of a violated unique or primary key. */
const UNIQUE_VIOLATION = "23505";

/**
 * Whether an error of a query (or its cause, as Drizzle wraps driver
 * errors) is a violated unique or primary key.
 */
export function isUniqueViolation(error: unknown): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current && current.code === UNIQUE_VIOLATION) return true;
  }
  return false;
}
