import type { IRequestSettings } from "@fundusstack/api-client";

/** What `approvals.approve` takes: an optional reason. */
export interface IApproveApprovalArgs extends IRequestSettings {
  /** Why; kept with the decision. */
  readonly reason?: string;
}
