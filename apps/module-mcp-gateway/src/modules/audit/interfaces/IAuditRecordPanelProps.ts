import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";
import type { AuditNames } from "./AuditNames.ts";

/** The record whose details are open, the explorer's state and how to close the panel. */
export interface IAuditRecordPanelProps {
  /** The record whose details are open; none closes the panel. */
  readonly recordId: string | undefined;
  /** The explorer's state. */
  readonly search: AuditSearch;
  /** Changes the explorer's state. */
  readonly setSearch: (search: AuditSearch) => void;
  /** The names of servers and virtual servers by id. */
  readonly names: AuditNames;
  /** Closes the panel. */
  readonly onClose: () => void;
}
