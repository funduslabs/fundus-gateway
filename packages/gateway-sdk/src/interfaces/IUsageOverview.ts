import type { components } from "../generated/v1.ts";

/** The calls of a time range per server and virtual server (`usage-overviews`): its attributes. */
export type IUsageOverview = Readonly<components["schemas"]["UsageOverviewsDocument"]["data"]["attributes"]>;
