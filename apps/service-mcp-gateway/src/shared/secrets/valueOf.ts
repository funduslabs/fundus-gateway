import { FundusError } from "@funduslabs/core";
import { ERROR_CODES, type IError, type IResult } from "@fundusstack/core";

/**
 * The value of a result of `@fundusstack/secrets`, or its error as the
 * gateway's `FundusError` with the same code, the status of the error code
 * registry and the detail as message, which names no secret.
 */
export function valueOf<TValue>(result: IResult<TValue, IError>): TValue {
  if (result.isOk) return result.value;
  const { code, detail, cause } = result.error;
  throw new FundusError(code, detail, {
    status: ERROR_CODES[code as keyof typeof ERROR_CODES].status,
    ...(cause === undefined ? {} : { cause }),
  });
}
