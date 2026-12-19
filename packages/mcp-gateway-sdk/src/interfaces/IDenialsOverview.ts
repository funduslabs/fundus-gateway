import type { components } from "../generated/v1.ts";

/** What was blocked in a time range (`denials-overviews`): its attributes. */
export type IDenialsOverview = Readonly<
  components["schemas"]["DenialsOverviewsDocument"]["data"]["attributes"]
>;
