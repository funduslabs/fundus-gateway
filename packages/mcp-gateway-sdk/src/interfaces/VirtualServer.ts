import type { components } from "../openapi/v1.ts";

/** A virtual server (`virtual-servers`): its id and attributes, flat. */
export type VirtualServer = { readonly id: string } & Readonly<
  components["schemas"]["VirtualServersAttributes"]
>;
