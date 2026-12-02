import type { components } from "../openapi/v1.ts";

/** A virtual server as the catalog shows it to the caller (`catalog-virtual-servers`): its id and attributes, flat. */
export type CatalogVirtualServer = { readonly id: string } & Readonly<
  components["schemas"]["CatalogVirtualServersAttributes"]
>;
