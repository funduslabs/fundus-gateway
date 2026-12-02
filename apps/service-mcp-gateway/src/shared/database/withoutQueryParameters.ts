/** A driver error of PostgreSQL, as far as the gateway reads it. */
interface PostgresFailure {
  readonly code: string;
  readonly constraint_name?: string;
}

/** The PostgreSQL error in an error's cause chain, if any. */
function postgresFailureOf(error: unknown): PostgresFailure | undefined {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current && typeof current.code === "string" && /^[0-9A-Z]{5}$/u.test(current.code)) {
      return current as unknown as PostgresFailure;
    }
  }
  return undefined;
}

/**
 * An error of a failed query without its statement and bound parameters,
 * which Drizzle puts into the message and which may hold upstream content
 * or secrets: only the SQLSTATE and the constraint stay, for
 * `isUniqueViolation` and the log. Any other error comes back unchanged.
 */
export function withoutQueryParameters(error: unknown): unknown {
  const failure = postgresFailureOf(error);
  if (failure === undefined) return error;
  const redacted = new Error(`A database query failed (SQLSTATE ${failure.code}).`);
  return Object.assign(redacted, {
    code: failure.code,
    ...(failure.constraint_name === undefined ? {} : { constraint_name: failure.constraint_name }),
  });
}
