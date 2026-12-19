/** The time range of an overview counted from the audit log. */
export interface IOverviewRange {
  /** Start of the range, inclusive (ISO 8601); seven days before its end when left out. */
  readonly from?: string;
  /** End of the range, exclusive (ISO 8601); now when left out. */
  readonly to?: string;
}
