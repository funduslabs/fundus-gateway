import type { ZedTokenStore } from "./ZedTokenStore.ts";

/**
 * The modules' ZedToken stores by SpiceDB object type
 * (`mcp_gateway/gateway`): a relationship change queued with the resource
 * `<type>:<id>` has its ZedToken stored by the store of `<type>`.
 */
export type ZedTokenStores = Readonly<Record<string, ZedTokenStore>>;
