import type { IApiError } from "@fundusstack/platform-sdk/api";
import { FundusError, type IResult } from "@fundusstack/platform-sdk/core";

/**
 * The value of a result for the tests, or its error thrown as the
 * `FundusError` the SDK threw before it returned results, so a test checks
 * values and errors directly.
 *
 * @param result - The result of a call of the SDK.
 * @returns The value.
 */
export function valueOfResult<TValue>(result: IResult<TValue, IApiError>): TValue {
  if (result.isOk) return result.value;
  const { code, detail, status, errors, retryAfter, cause } = result.error;
  throw new FundusError(code, detail, {
    status,
    details: { errors, ...(retryAfter === undefined ? {} : { retryAfter }) },
    ...(cause === undefined ? {} : { cause }),
  });
}
