import type { components } from "../generated/v1.ts";

/** What is stopped now (`stopped-overviews`): its attributes; a part the caller may not read is `null`. */
export type IStoppedOverview = Readonly<
  components["schemas"]["StoppedOverviewsDocument"]["data"]["attributes"]
>;
