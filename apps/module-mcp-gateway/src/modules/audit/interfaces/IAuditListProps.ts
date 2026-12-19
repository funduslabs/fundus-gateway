import type { IAuditRecordFilter } from "@fundusstack/mcp-gateway-sdk";
import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IAuditNames } from "./IAuditNames.ts";

/** The filtered range of the audit log and the names of its servers. */
export interface IAuditListProps {
  /** The explorer's state without the open record. */
  readonly search: IAuditSearch;
  /** The filter of the query. */
  readonly filter: IAuditRecordFilter;
  /** The names of servers and virtual servers by id. */
  readonly names: IAuditNames;
  /** Moves a preset range to end now; absent for a custom range. */
  readonly onRefresh: (() => void) | undefined;
}
