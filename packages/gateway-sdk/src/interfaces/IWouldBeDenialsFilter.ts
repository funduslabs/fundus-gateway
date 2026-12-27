/** What `audit.wouldBeDenials` counts: a time range, some servers, per tool or per server. */
export interface IWouldBeDenialsFilter {
  /** Start of the range, inclusive (ISO 8601); seven days before its end when left out. */
  readonly from?: string;
  /** End of the range, exclusive (ISO 8601); now when left out. */
  readonly to?: string;
  /** Only these servers. */
  readonly serverIds?: readonly string[];
  /** Count per `tool` (default) or per `server`. */
  readonly groupBy?: "tool" | "server";
}
