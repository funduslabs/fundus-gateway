import type { IOverviewPeriod } from "./IOverviewPeriod.ts";
import type { IOverviewRange } from "./IOverviewRange.ts";

/** The period the card counts, and its range. */
export interface IWouldBeDeniedCardProps {
  /** The period the card counts. */
  readonly period: IOverviewPeriod;
  /** The range of the period. */
  readonly range: IOverviewRange;
}
