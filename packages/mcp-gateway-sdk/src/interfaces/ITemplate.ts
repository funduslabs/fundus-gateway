import type { components } from "../generated/v1.ts";

/** A catalog template (`templates`): its id and attributes, flat. */
export type ITemplate = { readonly id: string } & Readonly<components["schemas"]["TemplatesAttributes"]>;
