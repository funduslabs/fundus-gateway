import { auditRanges } from "../../../constants/auditRanges.ts";
import type { IOverviewPeriod } from "../interfaces/IOverviewPeriod.ts";
import type { IOverviewRange } from "../interfaces/IOverviewRange.ts";

/**
 * The range of a period ending at `now`.
 * @param period The period.
 * @param now The end of the range, in milliseconds since the epoch.
 * @returns The range.
 */
export function overviewRangeOf(period: IOverviewPeriod, now: number): IOverviewRange {
  return { from: new Date(now - auditRanges[period]).toISOString(), to: new Date(now).toISOString() };
}
