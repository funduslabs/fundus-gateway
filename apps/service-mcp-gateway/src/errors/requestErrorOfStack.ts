import type { IError } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The `IRequestError` of the error of a stack package's result, such as the
 * `ApiError` of a platform call: its code, detail and source, with the error
 * itself as the cause. The error objects of another service's answer stay
 * in the cause, so the gateway's answer has one error object of its own.
 * @param error - The error of the stack package.
 * @returns The error.
 */
export function requestErrorOfStack(error: IError): IRequestError {
  return {
    code: error.code,
    detail: error.detail,
    ...(error.source === undefined ? {} : { source: error.source }),
    cause: error,
  };
}
