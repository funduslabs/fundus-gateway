import { FundusError } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";

/**
 * The `FundusError` of a `RequestError`, for code that still throws: same
 * code, detail, source, error objects and headers. Goes once every domain
 * returns results (FUN-261).
 * @param error - The error.
 * @returns The error to throw.
 */
export function fundusErrorOf(error: RequestError): FundusError {
  const { code, detail, source, errors, headers, cause } = error;
  const details = {
    ...(source === undefined ? {} : { source }),
    ...(errors === undefined || errors.length === 0 ? {} : { errors }),
    ...(headers === undefined ? {} : { headers }),
  };
  return new FundusError(code, detail, {
    ...(Object.keys(details).length === 0 ? {} : { details }),
    ...(cause === undefined ? {} : { cause }),
  });
}
