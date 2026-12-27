import { isErrorCode } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withoutQueryParameters } from "../repositories/withoutQueryParameters.ts";

/**
 * The `IRequestError` of what a library threw, for the function that turns it
 * into its result: an `Error` with a code of the registry (as a stack package
 * rejects with) keeps its code and message as the detail; anything else is
 * `500` `internal`. The thrown value, without the parameters of a failed
 * query, is the cause.
 * @param thrown - What was thrown or rejected with.
 * @returns The error.
 */
export function requestErrorOf(thrown: unknown): IRequestError {
  if (thrown instanceof Error && "code" in thrown && isErrorCode(thrown.code)) {
    return { code: thrown.code, detail: thrown.message, cause: thrown };
  }
  return {
    code: "internal",
    detail: "The request could not be completed.",
    cause: withoutQueryParameters(thrown),
  };
}
