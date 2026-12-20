import type { ApiError } from "@fundusstack/api-client";
import { isErrorCode } from "@fundusstack/core";

/** The codes of `@fundusstack/core` that the code type of `ApiError` (api-client 0.3) does not know yet. */
const CODES_UNKNOWN_TO_API_ERROR: readonly string[] = [
  "break_glass_user_required",
  "identity_provider_required",
];

/**
 * Whether a value is a code of the registry that an `ApiError` can carry.
 * It goes away once the SDK is on api-client 0.5, which shares the registry of core 0.11.
 *
 * @param code - The value to check.
 * @returns Whether it is such a code.
 */
export function isApiErrorCode(code: unknown): code is ApiError["code"] {
  return isErrorCode(code) && !CODES_UNKNOWN_TO_API_ERROR.includes(code);
}
