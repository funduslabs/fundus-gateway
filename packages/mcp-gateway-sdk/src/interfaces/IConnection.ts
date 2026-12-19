import type { components } from "../generated/v1.ts";

/**
 * A person's connection to a target system (`connections`): its id and
 * attributes, flat, with the server it reaches. Never a token.
 */
export type IConnection = { readonly id: string } & Readonly<
  components["schemas"]["ConnectionsAttributes"]
> & {
    /** The `oauth_per_person` server whose target system it reaches. */
    readonly serverId: string;
  };
