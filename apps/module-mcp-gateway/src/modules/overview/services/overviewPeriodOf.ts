import { DEFAULT_OVERVIEW_PERIOD } from "../constants/DEFAULT_OVERVIEW_PERIOD.ts";
import { OVERVIEW_PERIODS } from "../constants/OVERVIEW_PERIODS.ts";
import type { IOverviewPeriod } from "../interfaces/IOverviewPeriod.ts";

/**
 * Reads the period from the URL's search parameters; anything else is the default.
 * @param search The search parameters of the URL.
 * @returns The period they name, or the default.
 */
export function overviewPeriodOf(search: Readonly<Record<string, unknown>>): IOverviewPeriod {
  return OVERVIEW_PERIODS.find((period) => period === search["period"]) ?? DEFAULT_OVERVIEW_PERIOD;
}
