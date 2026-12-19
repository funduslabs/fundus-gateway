import type { ApprovalOutcome } from "@fundusstack/approvals";

/** What `decideApproval` needs: the request, the decision and why. */
export interface IApprovalDecisionArgs {
  /** UUIDv7. */
  readonly approvalId: string;
  /** Approve or reject. */
  readonly outcome: ApprovalOutcome;
  /** Why; required for a rejection. */
  readonly reason: string | undefined;
}
