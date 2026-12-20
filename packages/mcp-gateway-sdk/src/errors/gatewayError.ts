import type { ApiError } from "@fundusstack/api-client";
import { ERROR_CODES } from "@fundusstack/core";

/**
 * An `ApiError` of the SDK itself, refused before a request is sent, with
 * the status of its code.
 *
 * @param code - The code of the registry, one that `ApiError` knows.
 * @param detail - What is wrong.
 * @returns The error.
 */
export function gatewayError(code: ApiError["code"], detail: string): ApiError {
  return { code, detail, status: ERROR_CODES[code].status, errors: [] };
}
