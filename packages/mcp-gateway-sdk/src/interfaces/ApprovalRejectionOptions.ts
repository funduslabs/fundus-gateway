import type { RequestOptions } from "@fundusstack/api-client";

/** What `approvals.reject` takes: a rejection needs a reason. */
export interface ApprovalRejectionOptions extends RequestOptions {
  /** Why the request is rejected. */
  readonly reason: string;
}
