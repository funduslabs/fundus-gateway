import type { components } from "../generated/v1.ts";

/** The would-be denials of one tool or one server (`would-be-denials`): its id, attributes and related ids, flat. */
export type IWouldBeDenials = { readonly id: string } & Readonly<
  components["schemas"]["WouldBeDenials"]["attributes"]
> & {
    /** The server. */
    readonly serverId: string;
    /** The tool; `null` when counted by server. */
    readonly toolId: string | null;
  };
