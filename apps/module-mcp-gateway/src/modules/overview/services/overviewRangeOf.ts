import { auditRanges } from "../../../constants/auditRanges.ts";
import type { OverviewPeriod } from "../interfaces/OverviewPeriod.ts";
import type { OverviewRange } from "../interfaces/OverviewRange.ts";

/**
 * The range of a period ending at `now`.
 * @param period The period.
 * @param now The end of the range, in milliseconds since the epoch.
 * @returns The range.
 */
export function overviewRangeOf(period: OverviewPeriod, now: number): OverviewRange {
  return { from: new Date(now - auditRanges[period]).toISOString(), to: new Date(now).toISOString() };
}
