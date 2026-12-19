import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";

/** The tone of a re-identification's status. */
export const REIDENTIFICATION_TONE = {
  requested: "warning",
  approved: "info",
  rejected: "danger",
  revealed: "success",
  closed: "neutral",
} as const satisfies Record<IReidentification["status"], string>;
