import type { IApproval } from "./IApproval.ts";

/** The `filter[…]` of `approvals.list`; list values match any of them. */
export interface IApprovalFilter {
  /** Statuses. */
  readonly status?: readonly IApproval["status"][];
  /** Subject types. */
  readonly subjectType?: readonly IApproval["subjectType"][];
  /** Subject ids, e.g. the ids of servers. */
  readonly subject?: readonly string[];
}
