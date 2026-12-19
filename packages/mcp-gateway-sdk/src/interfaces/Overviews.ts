import type { components } from "../generated/v1.ts";

/** What was blocked in a time range (`denials-overviews`): its attributes. */
export type DenialsOverview = Readonly<
  components["schemas"]["DenialsOverviewsDocument"]["data"]["attributes"]
>;

/** The calls of a time range per server and virtual server (`usage-overviews`): its attributes. */
export type UsageOverview = Readonly<components["schemas"]["UsageOverviewsDocument"]["data"]["attributes"]>;

/** What waits for the caller's decision (`pending-overviews`): its attributes; a part the caller may not decide is `null`. */
export type PendingOverview = Readonly<
  components["schemas"]["PendingOverviewsDocument"]["data"]["attributes"]
>;

/** What is stopped now (`stopped-overviews`): its attributes; a part the caller may not read is `null`. */
export type StoppedOverview = Readonly<
  components["schemas"]["StoppedOverviewsDocument"]["data"]["attributes"]
>;
