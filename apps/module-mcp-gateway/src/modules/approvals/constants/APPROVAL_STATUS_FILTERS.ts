import type { IApproval } from "@fundusstack/mcp-gateway-sdk";

/** The status filters of the inbox, with the statuses each matches. */
export const APPROVAL_STATUS_FILTERS = {
  pending: ["pending"],
  decided: ["approved", "rejected"],
  closed: ["withdrawn", "expired"],
  all: undefined,
} as const satisfies Record<string, readonly IApproval["status"][] | undefined>;
