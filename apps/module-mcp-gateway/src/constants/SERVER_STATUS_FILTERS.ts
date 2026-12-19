import type { IServer } from "@fundusstack/mcp-gateway-sdk";

/** The status filters of the list, with the statuses each matches. */
export const SERVER_STATUS_FILTERS = {
  all: undefined,
  attention: ["discovery_pending", "pending_approval"],
  approved: ["approved"],
  blocked: ["blocked"],
  rejected: ["rejected"],
} as const satisfies Record<string, readonly IServer["status"][] | undefined>;
