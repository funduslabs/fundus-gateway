import type { IResult } from "@fundusstack/core";
import { type RequestError, toHttpError } from "@fundusstack/server";

/**
 * The value of a result of `@fundusstack/server`, or its error thrown as the
 * `HTTPError` that the error handler answers (status, error object, headers).
 * @param result - The result of reading or checking the request.
 * @returns Its value.
 */
export function orHttpError<TValue>(result: IResult<TValue, RequestError>): TValue {
  if (!result.isOk) throw toHttpError(result.error);
  return result.value;
}
