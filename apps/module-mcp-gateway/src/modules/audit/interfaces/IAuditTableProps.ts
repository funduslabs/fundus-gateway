import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IAuditNames } from "./IAuditNames.ts";

/** The records of a page of the audit log. */
export interface IAuditTableProps {
  /** The records. */
  readonly rows: readonly IAuditRecord[];
  /** Whether the records are still being read. */
  readonly isLoading: boolean;
  /** The explorer's state without the open record, for the links that open a record. */
  readonly search: IAuditSearch;
  /** The names of servers and virtual servers by id. */
  readonly names: IAuditNames;
}
