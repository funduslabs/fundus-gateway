import type { IListRowsRequest } from "@fundusstack/server-sdk/http";

/** A page request of `listReidentificationViews` with the filters of `listReidentifications`. */
export interface IReidentificationListFilters extends IListRowsRequest {
  /** Statuses, any of which matches; none filters nothing. */
  readonly statuses: readonly string[];
}
