import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";
import { auditRanges } from "../../../constants/auditRanges.ts";
import { searchParamsOf } from "../../../services/searchParamsOf.ts";

/** The periods the overview counts, each ending now: presets of the audit explorer within the gateway's 92 days. */
export const overviewPeriods = ["24h", "7d", "30d"] as const;

export type OverviewPeriod = (typeof overviewPeriods)[number];

/** The period when the URL names none: the gateway's default range. */
const defaultOverviewPeriod = "7d" satisfies OverviewPeriod;

/** A time range as the gateway answers it. */
export interface OverviewRange {
  readonly from: string;
  readonly to: string;
}

/** Reads the period from the URL's search parameters; anything else is the default. */
export function overviewPeriodOf(search: Readonly<Record<string, unknown>>): OverviewPeriod {
  return overviewPeriods.find((period) => period === search["period"]) ?? defaultOverviewPeriod;
}

/** The search parameters of a period, without the default. */
export function overviewSearchOf(period: OverviewPeriod): Record<string, string> {
  return period === defaultOverviewPeriod ? {} : { period };
}

/** The range of a period ending at `now`. */
export function overviewRangeOf(period: OverviewPeriod, now: number): OverviewRange {
  return { from: new Date(now - auditRanges[period]).toISOString(), to: new Date(now).toISOString() };
}

/** What a link into the audit explorer narrows the records of a range to. */
export type AuditLinkFilter = Partial<Pick<AuditSearch, "decision" | "server" | "tool" | "virtualServer">>;

/**
 * The search parameters of the audit explorer for the records an answer
 * counted: exactly the answer's range, narrowed by `filter`, so the list
 * holds the calls the card counted (and those since, for none).
 */
export function auditLinkOf(range: OverviewRange, filter: AuditLinkFilter = {}): Record<string, string> {
  return searchParamsOf({ range: "custom", from: range.from, to: range.to, decision: "all", ...filter });
}
