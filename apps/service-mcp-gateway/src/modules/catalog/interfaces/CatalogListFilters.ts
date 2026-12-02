import type { ListRowsRequest } from "@funduslabs/server";
import type { CatalogSearch } from "./CatalogSearch.ts";

/** A page request of `listCatalogVirtualServerRows` with the search of `listCatalogVirtualServers`. */
export interface CatalogListFilters extends ListRowsRequest {
  /** The search; none lists every virtual server with a tool in the catalog. */
  readonly search: CatalogSearch | undefined;
}
