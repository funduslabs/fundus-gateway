import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The `400` `invalid_request` of query parameters that match their schema but
 * not the rules of the operation, with one error object per parameter.
 *
 * @param issues - The query parameters that break a rule, each with the reason in words.
 * @returns The request error, with one error object per issue whose source is its parameter.
 */
export function invalidQueryError(
  issues: readonly { readonly parameter: string; readonly detail: string }[],
): IRequestError {
  return {
    code: "invalid_request",
    detail: "The request does not match the API document.",
    errors: issues.map(({ parameter, detail }) => ({ detail, source: { parameter } })),
  };
}
