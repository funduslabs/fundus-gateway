import type { components } from "../generated/v1.ts";

/** What waits for the caller's decision (`pending-overviews`): its attributes; a part the caller may not decide is `null`. */
export type IPendingOverview = Readonly<
  components["schemas"]["PendingOverviewsDocument"]["data"]["attributes"]
>;
