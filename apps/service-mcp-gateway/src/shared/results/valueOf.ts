import { FundusError, type IError, type IResult } from "@fundusstack/core";

/** What the stack packages fail with: `IError`, and the `ApiError` and `RequestError` that extend it. */
type StackError = IError & {
  readonly status?: number;
  readonly errors?: readonly unknown[];
  readonly headers?: Readonly<Record<string, string>>;
};

/**
 * The value of a result of a stack package, or its error thrown as a
 * `FundusError` with the same code and detail, the status of the answer or of
 * the error code registry, and the error objects and headers in `details`.
 * The service throws until it returns results itself (FUN-261).
 * @param result - The result.
 * @returns Its value.
 */
export function valueOf<TValue>(result: IResult<TValue, StackError>): TValue {
  if (result.isOk) return result.value;
  const { code, detail, status, errors, headers, cause } = result.error;
  const details = {
    ...(errors === undefined || errors.length === 0 ? {} : { errors }),
    ...(headers === undefined ? {} : { headers }),
  };
  throw new FundusError(code, detail, {
    ...(status === undefined ? {} : { status }),
    ...(Object.keys(details).length === 0 ? {} : { details }),
    ...(cause === undefined ? {} : { cause }),
  });
}
