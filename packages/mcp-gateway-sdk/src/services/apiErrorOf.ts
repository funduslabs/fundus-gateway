import type { ApiError } from "@fundusstack/api-client";
import { isErrorCode } from "@fundusstack/core";

/**
 * The `ApiError` of an error a query or mutation failed with, as
 * `valueOrThrow` throws it, or the `ApiError` itself, such as the error of
 * a result kept in state; `undefined` for anything else.
 *
 * @param error - The `error` of a query or mutation, or the error of a result.
 * @returns The `ApiError`, or `undefined`.
 */
export function apiErrorOf(error: unknown): ApiError | undefined {
  if (isApiError(error)) return error;
  return error instanceof Error && isApiError(error.cause) ? error.cause : undefined;
}

/** Whether a value has the shape of an `ApiError`. */
function isApiError(value: unknown): value is ApiError {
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
