import type { IListRowsRequest } from "@fundusstack/server-sdk/http";

/** A page request of `listVirtualServerRows` with the filters of `listVirtualServers`. */
export interface IVirtualServerListFilters extends IListRowsRequest {
  /** Text the name, slug or description contains, ignoring case. */
  readonly search: string | undefined;
}
