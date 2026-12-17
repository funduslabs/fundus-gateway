import { type IResult, isFundusError } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { fundusErrorOf } from "./fundusErrorOf.ts";

/**
 * The value of a result whose failure `requestErrorOf` may have caught, for
 * code that still throws: the caught error (a `FundusError`, a failed query
 * without its parameters) is thrown again as it was, so a caller sees the
 * error the work threw; any other error is thrown as its `FundusError`.
 * Goes once every domain returns results (FUN-261).
 * @param result - The result.
 * @returns Its value.
 */
export function rethrownValueOf<TValue>(result: IResult<TValue, RequestError>): TValue {
  if (result.isOk) return result.value;
  const { code, cause } = result.error;
  if (isFundusError(cause) || (code === "internal" && cause instanceof Error)) throw cause;
  throw fundusErrorOf(result.error);
}
