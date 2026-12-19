import type { components } from "../generated/v1.ts";

/** A virtual server (`virtual-servers`): its id and attributes, flat. */
export type VirtualServer = { readonly id: string } & Readonly<
  components["schemas"]["VirtualServersAttributes"]
>;
