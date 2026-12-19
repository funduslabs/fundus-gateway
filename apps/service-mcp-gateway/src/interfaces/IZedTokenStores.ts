import type { IZedTokenStore } from "./IZedTokenStore.ts";

/**
 * The modules' ZedToken stores by SpiceDB object type
 * (`mcp_gateway/gateway`): a relationship change queued with the resource
 * `<type>:<id>` has its ZedToken stored by the store of `<type>`.
 */
export type IZedTokenStores = Readonly<Record<string, IZedTokenStore>>;
