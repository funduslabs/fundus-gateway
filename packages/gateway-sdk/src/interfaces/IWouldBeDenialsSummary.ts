import type { components } from "../generated/v1.ts";
import type { IWouldBeDenials } from "./IWouldBeDenials.ts";

/** What enforcement would have blocked in a time range: the groups, most calls first, and the totals. */
export type IWouldBeDenialsSummary = Readonly<components["schemas"]["WouldBeDenialsListDocument"]["meta"]> & {
  readonly groups: readonly IWouldBeDenials[];
};
