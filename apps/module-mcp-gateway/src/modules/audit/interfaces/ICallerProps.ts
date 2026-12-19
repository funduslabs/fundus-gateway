import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";

/** The audit record whose caller is named. */
export interface ICallerProps {
  /** The record's caller and the caller's type. */
  readonly record: Pick<IAuditRecord, "principal" | "principalType">;
}
