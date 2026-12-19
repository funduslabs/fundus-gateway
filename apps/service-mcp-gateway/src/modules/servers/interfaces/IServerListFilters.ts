import type { ListRowsRequest } from "@fundusstack/server";

/** A page request of `listServerRows` with the filters of `listServers`. */
export interface IServerListFilters extends ListRowsRequest {
  /** Statuses, any of which matches; none filters nothing. */
  readonly statuses: readonly string[];
  /** Owner ids, any of which matches; none filters nothing. */
  readonly ownerIds: readonly string[];
  /** Text the name, description or prefix contains, ignoring case. */
  readonly search: string | undefined;
}
