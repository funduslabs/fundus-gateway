import type { components } from "../generated/v1.ts";

/** A tool of a server as its last discovery or check found it, with its pin (`tools`): its id and attributes, flat. */
export type ITool = { readonly id: string } & Readonly<components["schemas"]["ToolsAttributes"]>;
