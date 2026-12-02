import type { ApprovalPolicy } from "@funduslabs/approvals";

/**
 * The rules of a re-identification's approval (ADR 0003 §3.2, ADR 0027 §2):
 * one approver, never the requester, and a comment with every decision.
 */
export const reidentificationApprovalPolicy: ApprovalPolicy = {
  requiredApprovals: 1,
  separation: "four_eyes",
  decisionReason: "always",
};
