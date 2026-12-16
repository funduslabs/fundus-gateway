import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";
import type { AuditNames } from "./AuditNames.ts";

/** The explorer's state and the names of the servers to filter by. */
export interface IAuditScopeFiltersProps {
  /** The explorer's state. */
  readonly search: AuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: AuditSearch) => void;
  /** The names of servers and virtual servers by id. */
  readonly names: AuditNames;
}
