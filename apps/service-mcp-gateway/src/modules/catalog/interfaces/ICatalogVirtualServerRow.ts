import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";

/** A virtual server with at least one tool in the catalog. */
export interface ICatalogVirtualServerRow extends IVirtualServerRow {
  /** Whether its name, slug or description matches the search; `true` without one. */
  readonly isMatching: boolean;
}
