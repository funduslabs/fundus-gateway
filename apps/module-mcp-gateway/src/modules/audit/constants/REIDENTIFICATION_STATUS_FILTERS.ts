import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The status filters of the inbox, with the statuses each matches. */
export const REIDENTIFICATION_STATUS_FILTERS = {
  open: ["requested", "approved"],
  done: ["rejected", "revealed", "closed"],
  all: undefined,
} as const satisfies Record<string, readonly IReidentification["status"][] | undefined>;
