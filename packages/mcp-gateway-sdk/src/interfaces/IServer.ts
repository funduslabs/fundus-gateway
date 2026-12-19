import type { components } from "../generated/v1.ts";

/** A registered MCP server (`servers`): its id and attributes, flat. */
export type IServer = { readonly id: string } & Readonly<components["schemas"]["ServersAttributes"]>;
