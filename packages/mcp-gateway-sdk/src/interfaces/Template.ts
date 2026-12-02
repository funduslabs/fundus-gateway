import type { components } from "../openapi/v1.ts";

/** A catalog template (`templates`): its id and attributes, flat. */
export type Template = { readonly id: string } & Readonly<components["schemas"]["TemplatesAttributes"]>;
