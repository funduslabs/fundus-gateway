import type { IOverviewPeriod } from "../interfaces/IOverviewPeriod.ts";

/** The periods the overview counts, each ending now: presets of the audit explorer within the gateway's 92 days. */
export const OVERVIEW_PERIODS = ["24h", "7d", "30d"] as const satisfies readonly IOverviewPeriod[];
