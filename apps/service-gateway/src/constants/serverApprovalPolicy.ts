import type { IApprovalPolicy } from "@fundusstack/server-sdk/approvals";

/**
 * The rules a server's approval follows: one approver, who
 * may be the requester unless the tenant asks for a second person
 * (`openServerApproval`), and a reason for a rejection. `openApproval`
 * asks for a reason with every decision while the definitions have findings
 * (`approvalCheckOf`). A higher
 * `requiredApprovals` is a change of this value only; every request stores
 * the policy it was opened with.
 */
export const serverApprovalPolicy: IApprovalPolicy = {
  requiredApprovals: 1,
  separation: "none",
  decisionReason: "rejection",
};
