import type { IApproval } from "@fundusstack/mcp-gateway-sdk";

/** The tone of a request's status. */
export const APPROVAL_STATUS_TONE = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  withdrawn: "neutral",
  expired: "neutral",
} as const satisfies Record<IApproval["status"], string>;
