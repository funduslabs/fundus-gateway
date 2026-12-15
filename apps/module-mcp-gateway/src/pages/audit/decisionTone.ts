import type { AuditRecord } from "@fundusstack/mcp-gateway-sdk";

/** The tone of each decision of an audit record. */
export const decisionTone = {
  allowed: "success",
  observed: "warning",
  denied: "danger",
} as const satisfies Record<AuditRecord["decision"], string>;
