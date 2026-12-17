import { FundusError, type IError, type IResult, isFundusError } from "@fundusstack/core";

/** What the stack packages fail with: `IError`, and the `ApiError` and `RequestError` that extend it. */
type StackError = Omit<IError, "source"> & {
  readonly status?: number | undefined;
  readonly source?: unknown;
  readonly errors?: readonly unknown[] | undefined;
  readonly headers?: Readonly<Record<string, string>> | undefined;
};

/**
 * The value of a result of a stack package, or its error thrown as a
 * `FundusError` with the same code and detail, the status of the answer or of
 * the error code registry, and the source, error objects and headers in
 * `details`.
 * What `requestErrorOf` caught is thrown as it was, so code that still
 * throws sees the error it threw. The service throws until it returns
 * results itself (FUN-261).
 * @param result - The result.
 * @returns Its value.
 */
export function valueOf<TValue>(result: IResult<TValue, StackError>): TValue {
  if (result.isOk) return result.value;
  const { code, detail, status, source, errors, headers, cause } = result.error;
  // What `requestErrorOf` caught (a FundusError, a failed query) is thrown as it was.
  if (isFundusError(cause) || (code === "internal" && cause instanceof Error)) throw cause;
  const details = {
    ...(source === undefined ? {} : { source }),
    ...(errors === undefined || errors.length === 0 ? {} : { errors }),
    ...(headers === undefined ? {} : { headers }),
  };
  throw new FundusError(code, detail, {
    ...(status === undefined ? {} : { status }),
    ...(Object.keys(details).length === 0 ? {} : { details }),
    ...(cause === undefined ? {} : { cause }),
  });
}
