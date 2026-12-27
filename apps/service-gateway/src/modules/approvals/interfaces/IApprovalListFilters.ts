import type { IListRowsRequest } from "@fundusstack/server-sdk/http";

/** A page request of `listApprovalRows` with the filters of `listApprovals`. */
export interface IApprovalListFilters extends IListRowsRequest {
  /** Statuses, any of which matches; none filters nothing. */
  readonly statuses: readonly string[];
  /** Subject types, any of which matches; none filters nothing. */
  readonly subjectTypes: readonly string[];
  /** Subject ids, any of which matches; none filters nothing. */
  readonly subjectIds: readonly string[];
}
