import type { ListRowsRequest } from "@fundusstack/server";

/** A page request of `listVirtualServerRows` with the filters of `listVirtualServers`. */
export interface VirtualServerListFilters extends ListRowsRequest {
  /** Text the name, slug or description contains, ignoring case. */
  readonly search: string | undefined;
}
