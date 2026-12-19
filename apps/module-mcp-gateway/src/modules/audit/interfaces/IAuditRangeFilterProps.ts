import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";

/** The explorer's state whose time range is filtered. */
export interface IAuditRangeFilterProps {
  /** The explorer's state. */
  readonly search: IAuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: IAuditSearch) => void;
}
