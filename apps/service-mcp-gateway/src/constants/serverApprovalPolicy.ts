import type { IApprovalPolicy } from "@fundusstack/approvals";

/**
 * The rules a server's approval follows: one approver, who
 * may be the requester, and a reason for a rejection. A higher
 * `requiredApprovals` is a change of this value only; every request stores
 * the policy it was opened with.
 */
export const serverApprovalPolicy: IApprovalPolicy = {
  requiredApprovals: 1,
  separation: "none",
  decisionReason: "rejection",
};
