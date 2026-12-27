import type { IListRowsRequest } from "@fundusstack/server-sdk/http";

/** A page request of `listGrantRows` with the filters of `listPermissions`; an empty list filters nothing. */
export interface IGrantListFilters extends IListRowsRequest {
  /** Server ids: grants on the server and on its tools. */
  readonly serverIds: readonly string[];
  /** Tool ids: grants on the tool. */
  readonly toolIds: readonly string[];
  /** User, service account or team ids: grants to them directly. */
  readonly subjectIds: readonly string[];
  /** Accesses. */
  readonly accesses: readonly string[];
}
