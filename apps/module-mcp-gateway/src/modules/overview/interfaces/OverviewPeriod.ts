import type { overviewPeriods } from "../constants/overviewPeriods.ts";

/** A period of `overviewPeriods`. */
export type OverviewPeriod = (typeof overviewPeriods)[number];
