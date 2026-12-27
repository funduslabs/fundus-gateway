import type { IApiError } from "@fundusstack/platform-sdk/api";
import { ERROR_CODES, type IErrorCode } from "@fundusstack/platform-sdk/core";

/**
 * An `IApiError` of the SDK itself, refused before a request is sent, with
 * the status of its code.
 *
 * @param code - The code of the registry.
 * @param detail - What is wrong.
 * @returns The error.
 */
export function gatewayError(code: IErrorCode, detail: string): IApiError {
  return { code, detail, status: ERROR_CODES[code].status, errors: [] };
}
