import type { ICaller } from "../interfaces/ICaller.ts";

/**
 * Whether a value of a request's context is the caller that
 * `authenticatedOperation(...)` put there: an object with the caller's
 * tenant, principal, token and identity.
 * @param value - The value under `CALLER_KEY`.
 * @returns `true` for the caller, `false` when nothing or something else is there.
 */
export function isCaller(value: unknown): value is ICaller {
  return (
    typeof value === "object" &&
    value !== null &&
    "tenantId" in value &&
    "principal" in value &&
    "token" in value &&
    "identity" in value
  );
}
