import type { components } from "../generated/v1.ts";

/**
 * How MCP clients connect to a virtual server of the catalog
 * (`client-setups`): its id and attributes, flat. `mcpUrl` is checked to be
 * the virtual server's MCP path at the tenant origin the client calls.
 */
export type IClientSetup = { readonly id: string } & Readonly<
  components["schemas"]["ClientSetupsAttributes"]
>;
