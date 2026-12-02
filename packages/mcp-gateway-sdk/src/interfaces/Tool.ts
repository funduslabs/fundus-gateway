import type { components } from "../openapi/v1.ts";

/** A tool of a server as its last discovery found it (`tools`): its id and attributes, flat. */
export type Tool = { readonly id: string } & Readonly<components["schemas"]["ToolsAttributes"]>;
