import type { ITool } from "@fundusstack/mcp-gateway-sdk";

/** The tone of a tool's definition status: only an approved definition is served. */
export const TOOL_TONE = {
  approved: "success",
  pending_approval: "warning",
  changed: "warning",
  rejected: "danger",
} as const satisfies Record<ITool["status"], string>;
