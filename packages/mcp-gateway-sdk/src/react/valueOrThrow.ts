import type { ApiError } from "@fundusstack/api-client";
import type { IResult } from "@fundusstack/core";

/**
 * The value of a result, or its error thrown, for the `queryFn` or
 * `mutationFn` of TanStack Query, which takes a failure only as a thrown
 * error (07 Code style § 7.10 (2)). The thrown `Error` carries the
 * `ApiError` as its `cause`; `apiErrorOf` reads it back.
 *
 * @param result - The result of a call of the client.
 * @returns The value.
 */
export function valueOrThrow<TValue>(result: IResult<TValue, ApiError>): TValue {
  if (result.isOk) return result.value;
  throw Object.assign(new Error(result.error.detail, { cause: result.error }), { name: "ApiError" });
}
