import type { OverviewPeriod } from "./OverviewPeriod.ts";
import type { OverviewRange } from "./OverviewRange.ts";

/** The period the card counts, and its range. */
export interface IWouldBeDeniedCardProps {
  /** The period the card counts. */
  readonly period: OverviewPeriod;
  /** The range of the period. */
  readonly range: OverviewRange;
}
