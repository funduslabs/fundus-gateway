import type { IRequestSettings } from "@fundusstack/platform-sdk/api";

/** What `reidentifications.approve` and `reject` take: both decisions need a comment. */
export interface IReidentificationDecisionReason extends IRequestSettings {
  /** The approver's comment, 1 to 1,000 characters. */
  readonly reason: string;
}
