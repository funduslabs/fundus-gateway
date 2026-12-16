import type { CatalogTool } from "./CatalogTool.ts";

/**
 * What a person sees of a tool: `ready` to call, `connect` when they may
 * call it once their own account at its target system is connected, or why
 * they cannot use it.
 */
export type CatalogToolState = "ready" | "connect" | NonNullable<CatalogTool["reason"]>;
