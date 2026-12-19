import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import type { AuditNames } from "./AuditNames.ts";

/** The record whose call is described, and the names of its servers. */
export interface IAuditRecordCallDetailsProps {
  /** The record. */
  readonly record: IAuditRecord;
  /** The names of servers and virtual servers by id. */
  readonly names: AuditNames;
}
