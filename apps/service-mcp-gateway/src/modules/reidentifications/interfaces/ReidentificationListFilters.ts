import type { ListRowsRequest } from "@fundusstack/server";

/** A page request of `listReidentificationViews` with the filters of `listReidentifications`. */
export interface ReidentificationListFilters extends ListRowsRequest {
  /** Statuses, any of which matches; none filters nothing. */
  readonly statuses: readonly string[];
}
