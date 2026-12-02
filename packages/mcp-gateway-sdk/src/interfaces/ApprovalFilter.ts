import type { Approval } from "./Approval.ts";

/** The `filter[…]` of `approvals.list`; list values match any of them. */
export interface ApprovalFilter {
  /** Statuses. */
  readonly status?: readonly Approval["status"][];
  /** Subject types. */
  readonly subjectType?: readonly Approval["subjectType"][];
  /** Subject ids, e.g. the ids of servers. */
  readonly subject?: readonly string[];
}
