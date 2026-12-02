import type { RequestOptions } from "@funduslabs/api-client";

/** What `approvals.reject` takes: a rejection needs a reason. */
export interface ApprovalRejectionOptions extends RequestOptions {
  /** Why the request is rejected. */
  readonly reason: string;
}
