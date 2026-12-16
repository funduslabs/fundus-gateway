import type { Reidentification } from "@fundusstack/mcp-gateway-sdk";

/** The status filters of the inbox, with the statuses each matches. */
export const reidentificationStatusFilters = {
  open: ["requested", "approved"],
  done: ["rejected", "revealed", "closed"],
  all: undefined,
} as const satisfies Record<string, readonly Reidentification["status"][] | undefined>;
