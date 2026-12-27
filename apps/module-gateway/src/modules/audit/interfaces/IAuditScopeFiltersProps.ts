import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IAuditNames } from "./IAuditNames.ts";

/** The explorer's state and the names of the servers to filter by. */
export interface IAuditScopeFiltersProps {
  /** The explorer's state. */
  readonly search: IAuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: IAuditSearch) => void;
  /** The names of servers and virtual servers by id. */
  readonly names: IAuditNames;
}
