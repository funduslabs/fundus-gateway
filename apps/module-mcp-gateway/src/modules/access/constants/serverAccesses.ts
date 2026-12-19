import type { IPermission } from "@fundusstack/mcp-gateway-sdk";

/** What a grant on a whole server can give. */
export const serverAccesses = [
  "tools",
  "prompts",
  "resources",
  "sampling",
] as const satisfies readonly IPermission["access"][];
