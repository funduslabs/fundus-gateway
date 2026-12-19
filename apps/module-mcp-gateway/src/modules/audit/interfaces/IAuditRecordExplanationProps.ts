import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";

/** The record whose decision is explained. */
export interface IAuditRecordExplanationProps {
  /** The record. */
  readonly record: IAuditRecord;
}
