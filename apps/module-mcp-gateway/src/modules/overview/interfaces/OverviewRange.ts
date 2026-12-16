/** A time range as the gateway answers it. */
export interface OverviewRange {
  /** The start of the range, an ISO 8601 time. */
  readonly from: string;
  /** The end of the range, an ISO 8601 time. */
  readonly to: string;
}
