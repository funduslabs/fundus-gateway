import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";

/** The record whose caller the actions concern, and the explorer's state. */
export interface IAuditRecordCallerActionsProps {
  /** The record. */
  readonly record: IAuditRecord;
  /** The explorer's state. */
  readonly search: AuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: AuditSearch) => void;
}
