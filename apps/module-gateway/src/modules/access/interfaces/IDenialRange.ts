/** The range of the counted calls, as the gateway reports it. */
export interface IDenialRange {
  /** The start of the range, an ISO 8601 timestamp. */
  readonly from: string;
  /** The end of the range, an ISO 8601 timestamp. */
  readonly to: string;
}
