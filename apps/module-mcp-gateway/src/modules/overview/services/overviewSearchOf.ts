import { defaultOverviewPeriod } from "../constants/defaultOverviewPeriod.ts";
import type { OverviewPeriod } from "../interfaces/OverviewPeriod.ts";

/**
 * The search parameters of a period, without the default.
 * @param period The period.
 * @returns The search parameters that name it.
 */
export function overviewSearchOf(period: OverviewPeriod): Record<string, string> {
  return period === defaultOverviewPeriod ? {} : { period };
}
