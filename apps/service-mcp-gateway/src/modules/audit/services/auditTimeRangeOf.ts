import { FundusError } from "@fundusstack/core";
import type { AuditTimeRange } from "../interfaces/AuditTimeRange.ts";

/** `400` `invalid_request` for a time range the operation does not count over. */
function invalidRange(message: string): FundusError {
  return new FundusError("invalid_request", message, {
    status: 400,
    details: { source: { parameter: "filter[from]" } },
  });
}

/**
 * The time range of an aggregate over the audit records from
 * `filter[from]` and `filter[to]`: by default the `defaultMs` before now,
 * at most `maxDays` long, `from` before `to`, and within the years
 * PostgreSQL stores (`400` otherwise).
 */
export function auditTimeRangeOf(
  query: { readonly "filter[from]"?: string | undefined; readonly "filter[to]"?: string | undefined },
  limits: { readonly defaultMs: number; readonly maxDays: number },
): AuditTimeRange {
  const to = query["filter[to]"] === undefined ? new Date() : new Date(query["filter[to]"]);
  const from =
    query["filter[from]"] === undefined
      ? new Date(to.getTime() - limits.defaultMs)
      : new Date(query["filter[from]"]);
  // An offset can carry a valid timestamp past the years PostgreSQL stores.
  for (const bound of [from, to]) {
    const year = bound.getUTCFullYear();
    if (Number.isNaN(year) || year < 1 || year > 9999) {
      throw invalidRange("The time range must lie between the years 1 and 9999.");
    }
  }
  if (from.getTime() >= to.getTime()) throw invalidRange("filter[from] must be before filter[to].");
  if (to.getTime() - from.getTime() > limits.maxDays * 24 * 60 * 60 * 1000) {
    throw invalidRange(`The time range must not be longer than ${limits.maxDays} days.`);
  }
  return { from, to };
}
