import type { components } from "../generated/v1.ts";
import type { WouldBeDenials } from "./WouldBeDenials.ts";

/** What enforcement would have blocked in a time range: the groups, most calls first, and the totals. */
export type WouldBeDenialsSummary = Readonly<components["schemas"]["WouldBeDenialsListDocument"]["meta"]> & {
  readonly groups: readonly WouldBeDenials[];
};
