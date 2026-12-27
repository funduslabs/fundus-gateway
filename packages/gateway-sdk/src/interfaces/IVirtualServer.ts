import type { components } from "../generated/v1.ts";

/** A virtual server (`virtual-servers`): its id and attributes, flat. */
export type IVirtualServer = { readonly id: string } & Readonly<
  components["schemas"]["VirtualServersAttributes"]
>;
