import type { components } from "../generated/v1.ts";

/**
 * A grant (`permissions`): its id and attributes, flat, with the server it
 * is on (or the server of its tool) and the tool, `null` for a server grant.
 */
export type IPermission = { readonly id: string } & Readonly<
  components["schemas"]["PermissionsAttributes"]
> & {
    /** The server granted on, or the server of the tool granted on. */
    readonly serverId: string;
    /** The tool granted on; `null` for a grant on the whole server. */
    readonly toolId: string | null;
  };
