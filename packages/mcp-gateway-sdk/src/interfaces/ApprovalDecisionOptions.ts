import type { RequestOptions } from "@funduslabs/api-client";

/** What `approvals.approve` takes: an optional reason. */
export interface ApprovalDecisionOptions extends RequestOptions {
  /** Why; kept with the decision. */
  readonly reason?: string;
}
