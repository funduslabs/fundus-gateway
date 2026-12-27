import type { IListRowsRequest } from "@fundusstack/server-sdk/http";
import type { ICatalogSearch } from "./ICatalogSearch.ts";

/** A page request of `listCatalogVirtualServerRows` with the search of `listCatalogVirtualServers`. */
export interface ICatalogListFilters extends IListRowsRequest {
  /** The search; none lists every virtual server with a tool in the catalog. */
  readonly search: ICatalogSearch | undefined;
}
