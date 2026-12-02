import type { ApprovalOutcome } from "@funduslabs/approvals";

/** What `decideApproval` needs: the request, the decision and why. */
export interface ApprovalDecisionInput {
  /** `apv_…`. */
  readonly approvalId: string;
  /** Approve or reject. */
  readonly outcome: ApprovalOutcome;
  /** Why; required for a rejection. */
  readonly reason: string | undefined;
}
