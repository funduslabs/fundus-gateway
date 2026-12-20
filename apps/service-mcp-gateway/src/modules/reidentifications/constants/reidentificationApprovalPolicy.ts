import type { IApprovalPolicy } from "@fundusstack/approvals";

/**
 * The rules of a re-identification's approval:
 * one approver, never the requester, and a comment with every decision.
 */
export const reidentificationApprovalPolicy: IApprovalPolicy = {
  requiredApprovals: 1,
  separation: "four_eyes",
  decisionReason: "always",
};
