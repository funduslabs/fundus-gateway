import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";
import type { AuditNames } from "./AuditNames.ts";

/** The record whose details are shown and the explorer's state. */
export interface IAuditRecordDetailProps {
  /** The record. */
  readonly recordId: string;
  /** The explorer's state. */
  readonly search: AuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: AuditSearch) => void;
  /** The names of servers and virtual servers by id. */
  readonly names: AuditNames;
}
