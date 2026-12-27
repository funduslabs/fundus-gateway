import type { IListRowsRequest } from "@fundusstack/server-sdk/http";

/** A page request of `listServerRows` with the filters of `listServers`. */
export interface IServerListFilters extends IListRowsRequest {
  /** Statuses, any of which matches; none filters nothing. */
  readonly statuses: readonly string[];
  /** Owner ids, any of which matches; none filters nothing. */
  readonly ownerIds: readonly string[];
  /** Text the name, description or prefix contains, ignoring case. */
  readonly search: string | undefined;
}
