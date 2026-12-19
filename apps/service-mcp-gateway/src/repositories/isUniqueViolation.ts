/** PostgreSQL's SQLSTATE of a violated unique or primary key. */
const UNIQUE_VIOLATION = "23505";

/**
 * Whether an error of a query (or its cause, as Drizzle wraps driver
 * errors) is a violated unique or primary key; with `constraint`, a
 * violation of that key or unique index only.
 *
 * @param error - The error a query threw.
 * @param constraint - The name of the key or unique index; any one when omitted.
 * @returns True if the first cause with SQLSTATE `23505` violated the given key.
 */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current && current.code === UNIQUE_VIOLATION) {
      return (
        constraint === undefined || ("constraint_name" in current && current.constraint_name === constraint)
      );
    }
  }
  return false;
}
