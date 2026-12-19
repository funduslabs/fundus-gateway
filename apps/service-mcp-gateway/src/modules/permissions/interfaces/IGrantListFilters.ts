import type { ListRowsRequest } from "@fundusstack/server";

/** A page request of `listGrantRows` with the filters of `listPermissions`; an empty list filters nothing. */
export interface IGrantListFilters extends ListRowsRequest {
  /** Server ids: grants on the server and on its tools. */
  readonly serverIds: readonly string[];
  /** Tool ids: grants on the tool. */
  readonly toolIds: readonly string[];
  /** User, service account or team ids: grants to them directly. */
  readonly subjectIds: readonly string[];
  /** Accesses. */
  readonly accesses: readonly string[];
}
