import type { RequestOptions } from "@fundusstack/api-client";

/** What `reidentifications.approve` and `reject` take: both decisions need a comment. */
export interface ReidentificationDecisionOptions extends RequestOptions {
  /** The approver's comment, 1 to 1,000 characters. */
  readonly reason: string;
}
