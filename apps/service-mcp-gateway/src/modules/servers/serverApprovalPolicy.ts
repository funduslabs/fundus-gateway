import type { ApprovalPolicy } from "@funduslabs/approvals";

/**
 * The rules a server's approval follows (ADR 0009 §2): one approver, who
 * may be the requester, and a reason for a rejection. A higher
 * `requiredApprovals` is a change of this value only; every request stores
 * the policy it was opened with.
 */
export const serverApprovalPolicy: ApprovalPolicy = {
  requiredApprovals: 1,
  separation: "none",
  decisionReason: "rejection",
};
