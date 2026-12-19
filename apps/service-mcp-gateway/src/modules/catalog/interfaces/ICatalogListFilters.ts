import type { ListRowsRequest } from "@fundusstack/server";
import type { ICatalogSearch } from "./ICatalogSearch.ts";

/** A page request of `listCatalogVirtualServerRows` with the search of `listCatalogVirtualServers`. */
export interface ICatalogListFilters extends ListRowsRequest {
  /** The search; none lists every virtual server with a tool in the catalog. */
  readonly search: ICatalogSearch | undefined;
}
