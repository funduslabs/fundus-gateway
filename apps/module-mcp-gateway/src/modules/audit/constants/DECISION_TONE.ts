import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";

/** The tone of each decision of an audit record. */
export const DECISION_TONE = {
  allowed: "success",
  observed: "warning",
  denied: "danger",
} as const satisfies Record<IAuditRecord["decision"], string>;
