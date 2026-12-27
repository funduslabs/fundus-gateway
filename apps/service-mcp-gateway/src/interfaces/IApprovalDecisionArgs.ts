import type { IApprovalOutcome } from "@fundusstack/server-sdk/approvals";

/** What `decideApproval` needs: the request, the decision and why. */
export interface IApprovalDecisionArgs {
  /** UUIDv7. */
  readonly approvalId: string;
  /** Approve or reject. */
  readonly outcome: IApprovalOutcome;
  /** Why; required for a rejection. */
  readonly reason: string | undefined;
}
