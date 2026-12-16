import type { ConsoleFundusError } from "../interfaces/ConsoleFundusError.ts";

/**
 * Whether a value is a `FundusError` of any copy of the core package,
 * recognised by its shape: `isFundusError` of `@fundusstack/core` recognises
 * only its own copy, and the gateway's SDK and the platform's `fetch` may
 * bring different ones.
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
