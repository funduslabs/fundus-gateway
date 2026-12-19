import type { RequestOptions } from "@fundusstack/api-client";

/** What `approvals.approve` takes: an optional reason. */
export interface IApproveApprovalArgs extends RequestOptions {
  /** Why; kept with the decision. */
  readonly reason?: string;
}
