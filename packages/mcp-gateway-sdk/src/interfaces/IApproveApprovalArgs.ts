import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** What `approvals.approve` takes: an optional reason. */
export interface IApproveApprovalArgs extends IRequestSettings {
  /** Why; kept with the decision. */
  readonly reason?: string;
}
