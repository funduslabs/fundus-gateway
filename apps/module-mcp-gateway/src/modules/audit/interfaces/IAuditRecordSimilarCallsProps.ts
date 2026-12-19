import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";

/** The record whose similar calls the list narrows to, and the explorer's state. */
export interface IAuditRecordSimilarCallsProps {
  /** The record. */
  readonly record: IAuditRecord;
  /** The explorer's state. */
  readonly search: AuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: AuditSearch) => void;
}
