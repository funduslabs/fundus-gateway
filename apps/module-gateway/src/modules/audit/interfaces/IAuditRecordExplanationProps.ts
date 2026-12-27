import type { IAuditRecord } from "@fundusstack/gateway-sdk";

/** The record whose decision is explained. */
export interface IAuditRecordExplanationProps {
  /** The record. */
  readonly record: IAuditRecord;
}
