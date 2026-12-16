/** What the console reads of a `FundusError`: its code, HTTP status and details. */
export interface ConsoleFundusError extends Error {
  /** The error code, such as `not_found` or the gateway's `credential_rejected`. */
  readonly code: string;
  /** The HTTP status of the answer. */
  readonly status: number;
  /** The error objects of the answer (`errors`) and other details. */
  readonly details: Record<string, unknown> | undefined;
}

/**
 * Whether a value is a `FundusError` of any copy of the core package,
 * recognised by its shape. The gateway's SDK throws those of
 * `@funduslabs/core`, the platform's `fetch` and SDK those of
 * `@fundusstack/core`, whose `isFundusError` recognises only its own, until
 * the gateway's packages move to `@fundusstack/core` (FUN-279).
 * @param value The value to check.
 * @returns `true` for a `FundusError`.
 */
export function isFundusError(value: unknown): value is ConsoleFundusError {
  return (
    value instanceof Error &&
    value.name === "FundusError" &&
    typeof (value as Partial<ConsoleFundusError>).code === "string" &&
    typeof (value as Partial<ConsoleFundusError>).status === "number"
  );
}
