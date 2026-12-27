import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IAuditNames } from "./IAuditNames.ts";

/** The record whose details are shown and the explorer's state. */
export interface IAuditRecordDetailProps {
  /** The record. */
  readonly recordId: string;
  /** The explorer's state. */
  readonly search: IAuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: IAuditSearch) => void;
  /** The names of servers and virtual servers by id. */
  readonly names: IAuditNames;
}
