import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IAuditTimeRange } from "../interfaces/IAuditTimeRange.ts";

/** `400` `invalid_request` for a time range the operation does not count over. */
function invalidRange(detail: string): IRequestError {
  return { code: "invalid_request", detail, source: { parameter: "filter[from]" } };
}

/**
 * The time range of an aggregate over the audit records from
 * `filter[from]` and `filter[to]`: by default the `defaultMs` before now,
 * at most `maxDays` long, `from` before `to`, and within the years
 * PostgreSQL stores (`400` otherwise).
 *
 * @param query - The request's query with the optional `filter[from]` and `filter[to]` timestamps.
 * @param limits - The default length in milliseconds and the longest range in days.
 * @returns The range, or `invalid_request` on `filter[from]` for a range outside the limits.
 */
export function auditTimeRangeOf(
  query: { readonly "filter[from]"?: string | undefined; readonly "filter[to]"?: string | undefined },
  limits: { readonly defaultMs: number; readonly maxDays: number },
): IResult<IAuditTimeRange, IRequestError> {
  const to = query["filter[to]"] === undefined ? new Date() : new Date(query["filter[to]"]);
  const from =
    query["filter[from]"] === undefined
      ? new Date(to.getTime() - limits.defaultMs)
      : new Date(query["filter[from]"]);
  // An offset can carry a valid timestamp past the years PostgreSQL stores.
  for (const bound of [from, to]) {
    const year = bound.getUTCFullYear();
    if (Number.isNaN(year) || year < 1 || year > 9999) {
      return err(invalidRange("The time range must lie between the years 1 and 9999."));
    }
  }
  if (from.getTime() >= to.getTime()) return err(invalidRange("filter[from] must be before filter[to]."));
  if (to.getTime() - from.getTime() > limits.maxDays * 24 * 60 * 60 * 1000) {
    return err(invalidRange(`The time range must not be longer than ${limits.maxDays} days.`));
  }
  return ok({ from, to });
}
