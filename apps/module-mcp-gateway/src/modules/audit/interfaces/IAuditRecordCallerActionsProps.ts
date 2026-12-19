import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";

/** The record whose caller the actions concern, and the explorer's state. */
export interface IAuditRecordCallerActionsProps {
  /** The record. */
  readonly record: IAuditRecord;
  /** The explorer's state. */
  readonly search: IAuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: IAuditSearch) => void;
}
