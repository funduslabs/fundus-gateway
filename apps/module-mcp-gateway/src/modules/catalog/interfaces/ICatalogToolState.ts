import type { ICatalogTool } from "./ICatalogTool.ts";

/**
 * What a person sees of a tool: `ready` to call, `connect` when they may
 * call it once their own account at its target system is connected, or why
 * they cannot use it.
 */
export type ICatalogToolState = "ready" | "connect" | NonNullable<ICatalogTool["reason"]>;
