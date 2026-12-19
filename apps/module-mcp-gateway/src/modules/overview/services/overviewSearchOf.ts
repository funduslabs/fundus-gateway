import { DEFAULT_OVERVIEW_PERIOD } from "../constants/DEFAULT_OVERVIEW_PERIOD.ts";
import type { IOverviewPeriod } from "../interfaces/IOverviewPeriod.ts";

/**
 * The search parameters of a period, without the default.
 * @param period The period.
 * @returns The search parameters that name it.
 */
export function overviewSearchOf(period: IOverviewPeriod): Record<string, string> {
  return period === DEFAULT_OVERVIEW_PERIOD ? {} : { period };
}
