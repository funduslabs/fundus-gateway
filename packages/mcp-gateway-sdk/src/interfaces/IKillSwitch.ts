import type { components } from "../generated/v1.ts";

/**
 * A kill switch (`kill-switches`): its id and attributes, flat, with the
 * stopped server (or the server of the stopped tool) and tool, `null` when
 * the scope has none.
 */
export type IKillSwitch = { readonly id: string } & Readonly<
  components["schemas"]["KillSwitchesAttributes"]
> & {
    /** The stopped server, or the server of the stopped tool; `null` for a person. */
    readonly serverId: string | null;
    /** The stopped tool; `null` unless the scope is `tool`. */
    readonly toolId: string | null;
  };
