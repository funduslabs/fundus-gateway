import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";

/**
 * The value of a result, or its error thrown, for the `queryFn` or
 * `mutationFn` of TanStack Query, which takes a failure only as a thrown
 * error (07 Code style § 7.10 (2)). The thrown `Error` carries the
 * `IApiError` as its `cause`, which `apiErrorOf` reads back, and its `code`,
 * so that a usage event can name the refusal without its text.
 *
 * @param result - The result of a call of the client.
 * @returns The value.
 */
export function valueOrThrow<TValue>(result: IResult<TValue, IApiError>): TValue {
  if (result.isOk) return result.value;
  const { code, detail } = result.error;
  throw Object.assign(new Error(detail, { cause: result.error }), { name: "ApiError", code });
}
