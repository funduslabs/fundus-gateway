import type { IOverviewCard } from "../interfaces/IOverviewCard.ts";

/** The question cards of the overview, in page order. */
export const OVERVIEW_CARDS = [
  "denied",
  "usage",
  "pending",
  "wouldBeDenied",
  "stopped",
] as const satisfies readonly IOverviewCard[];
