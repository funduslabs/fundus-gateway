import type { Approval } from "@fundusstack/mcp-gateway-sdk";

/** The status filters of the inbox, with the statuses each matches. */
export const approvalStatusFilters = {
  pending: ["pending"],
  decided: ["approved", "rejected"],
  closed: ["withdrawn", "expired"],
  all: undefined,
} as const satisfies Record<string, readonly Approval["status"][] | undefined>;
