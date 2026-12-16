import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";

/** The explorer's state whose time range is filtered. */
export interface IAuditRangeFilterProps {
  /** The explorer's state. */
  readonly search: AuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: AuditSearch) => void;
}
