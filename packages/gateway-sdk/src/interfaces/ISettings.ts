import type { components } from "../generated/v1.ts";

/** The settings of the tenant's gateway (`settings`): the tenant's id and the attributes, flat. */
export type ISettings = { readonly id: string } & Readonly<components["schemas"]["Settings"]["attributes"]>;
