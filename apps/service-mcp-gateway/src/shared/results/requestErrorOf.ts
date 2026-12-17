import { isFundusError } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { withoutQueryParameters } from "../database/withoutQueryParameters.ts";

/**
 * The `RequestError` of what a library or not yet converted code threw, for
 * the function that turns it into its result. A `FundusError` keeps its
 * code, detail, source, errors and headers, and is the cause (FUN-261);
 * anything else is `500` `internal`, with the thrown value, without the
 * parameters of a failed query, as the cause.
 * @param thrown - What was thrown or rejected with.
 * @returns The error.
 */
export function requestErrorOf(thrown: unknown): RequestError {
  if (!isFundusError(thrown)) {
    return {
      code: "internal",
      detail: "The request could not be completed.",
      cause: withoutQueryParameters(thrown),
    };
  }
  const details = (thrown.details ?? {}) as Pick<RequestError, "source" | "errors" | "headers">;
  return {
    code: thrown.code,
    detail: thrown.message,
    ...(details.source === undefined ? {} : { source: details.source }),
    ...(details.errors === undefined ? {} : { errors: details.errors }),
    ...(details.headers === undefined ? {} : { headers: details.headers }),
    cause: thrown,
  };
}
