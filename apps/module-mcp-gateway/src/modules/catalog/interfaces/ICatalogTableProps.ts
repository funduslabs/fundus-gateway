import type { CatalogVirtualServer } from "@fundusstack/mcp-gateway-sdk";

/** The virtual servers of a page of the catalog. */
export interface ICatalogTableProps {
  /** The virtual servers. */
  readonly rows: readonly CatalogVirtualServer[];
  /** Whether the page is still being read. */
  readonly isLoading: boolean;
}
