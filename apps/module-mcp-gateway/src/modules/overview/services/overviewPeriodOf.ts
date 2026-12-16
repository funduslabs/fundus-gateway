import { defaultOverviewPeriod } from "../constants/defaultOverviewPeriod.ts";
import { overviewPeriods } from "../constants/overviewPeriods.ts";
import type { OverviewPeriod } from "../interfaces/OverviewPeriod.ts";

/**
 * Reads the period from the URL's search parameters; anything else is the default.
 * @param search The search parameters of the URL.
 * @returns The period they name, or the default.
 */
export function overviewPeriodOf(search: Readonly<Record<string, unknown>>): OverviewPeriod {
  return overviewPeriods.find((period) => period === search["period"]) ?? defaultOverviewPeriod;
}
