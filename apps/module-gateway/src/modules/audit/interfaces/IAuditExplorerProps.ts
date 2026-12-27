import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IAuditFilter } from "./IAuditFilter.ts";

/** The explorer's state in the URL, the filter it makes and where a preset range ends. */
export interface IAuditExplorerProps {
  /** The explorer's state, from the URL's search parameters. */
  readonly search: IAuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: IAuditSearch) => void;
  /** The filter of the list, `undefined` while the range is incomplete. */
  readonly filter: IAuditFilter;
  /** Where a preset range ends. */
  readonly now: number;
  /** Moves a preset range to end now. */
  readonly onRefresh: () => void;
}
