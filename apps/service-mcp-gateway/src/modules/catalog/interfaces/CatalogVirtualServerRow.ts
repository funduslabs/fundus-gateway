import type { VirtualServerRow } from "../../virtual_servers/index.ts";

/** A virtual server with at least one tool in the catalog. */
export interface CatalogVirtualServerRow extends VirtualServerRow {
  /** Whether its name, slug or description matches the search; `true` without one. */
  readonly matches: boolean;
}
