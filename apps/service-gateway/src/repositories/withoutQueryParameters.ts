import type { IQueryFailure } from "../interfaces/IQueryFailure.ts";

/** A SQLSTATE of PostgreSQL: five digits or capital letters. */
const SQLSTATE = /^[0-9A-Z]{5}$/u;

/** A driver error code such as `ECONNRESET` or `CONNECTION_CLOSED`. */
const DRIVER_CODE = /^[A-Z][A-Z0-9_]{1,63}$/u;

/** Whether an error is Drizzle's wrapper of a failed query, whose message holds the statement and its parameters. */
function isQueryError(error: Error): boolean {
  return error.name === "DrizzleQueryError" || error.message.startsWith("Failed query");
}

/** The code (and constraint) of the first error in the chain that has one. */
function failureOf(error: unknown): IQueryFailure {
  for (let current = error; current instanceof Error; current = current.cause) {
    if (!("code" in current) || typeof current.code !== "string") continue;
    if (SQLSTATE.test(current.code)) {
      const constraint = "constraint_name" in current ? current.constraint_name : undefined;
      return {
        code: current.code,
        ...(typeof constraint === "string" ? { constraint_name: constraint } : {}),
      };
    }
    if (DRIVER_CODE.test(current.code)) return { code: current.code };
  }
  return {};
}

/**
 * An error of a failed query without its statement and bound parameters,
 * which Drizzle puts into the message and which may hold upstream content
 * or secrets: only the SQLSTATE (or the driver's code, e.g. `ECONNRESET`)
 * and the constraint stay, for `isUniqueViolation` and the log. Every
 * other error comes back unchanged.
 *
 * @param error - The error a query threw.
 * @returns A new error with only the code and constraint, or the given error if it is not of the database.
 */
export function withoutQueryParameters(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  const failure = failureOf(error);
  const fromDatabase = isQueryError(error) || SQLSTATE.test(failure.code ?? "");
  if (!fromDatabase) return error;
  const redacted = new Error(
    failure.code === undefined ? "A database query failed." : `A database query failed (${failure.code}).`,
  );
  return Object.assign(redacted, failure);
}
