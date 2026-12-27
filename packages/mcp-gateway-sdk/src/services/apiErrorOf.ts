import type { IApiError } from "@fundusstack/platform-sdk/api";
import { isErrorCode } from "@fundusstack/platform-sdk/core";

/**
 * The `IApiError` of an error a query or mutation failed with, as
 * `valueOrThrow` throws it, or the `IApiError` itself, such as the error of
 * a result kept in state; `undefined` for anything else.
 *
 * @param error - The `error` of a query or mutation, or the error of a result.
 * @returns The `IApiError`, or `undefined`.
 */
export function apiErrorOf(error: unknown): IApiError | undefined {
  if (isApiError(error)) return error;
  return error instanceof Error && isApiError(error.cause) ? error.cause : undefined;
}

/** Whether a value has the shape of an `IApiError`. */
function isApiError(value: unknown): value is IApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    isErrorCode(value.code) &&
    "detail" in value &&
    typeof value.detail === "string" &&
    "status" in value &&
    typeof value.status === "number" &&
    "errors" in value &&
    Array.isArray(value.errors)
  );
}
