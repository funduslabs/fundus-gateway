import type { components } from "../generated/v1.ts";

/** A catalog template (`templates`): its id and attributes, flat. */
export type Template = { readonly id: string } & Readonly<components["schemas"]["TemplatesAttributes"]>;
