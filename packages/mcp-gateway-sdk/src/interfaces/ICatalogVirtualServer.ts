import type { components } from "../generated/v1.ts";

/**
 * A virtual server as the catalog shows it to the caller
 * (`catalog-virtual-servers`): its id and attributes, flat, and `mcpUrl`,
 * the URL MCP clients connect to: `mcpPath` at the tenant URL.
 */
export type ICatalogVirtualServer = { readonly id: string; readonly mcpUrl: string } & Readonly<
  components["schemas"]["CatalogVirtualServersAttributes"]
>;
