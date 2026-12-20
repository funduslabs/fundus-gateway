import type { IRequestSettings } from "@fundusstack/api-client";

/** What `approvals.reject` takes: a rejection needs a reason. */
export interface IRejectApprovalArgs extends IRequestSettings {
  /** Why the request is rejected. */
  readonly reason: string;
}
