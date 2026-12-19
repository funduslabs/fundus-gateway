import type { IApproval } from "@fundusstack/mcp-gateway-sdk";
import type { IApprovalOutcome } from "../interfaces/IApprovalOutcome.ts";

/**
 * Whether the request's policy requires a reason for an outcome: a
 * rejection unless reasons are optional, an approval only when they are
 * always required.
 * @param approval The request.
 * @param outcome The outcome whose dialog is open, if any.
 * @returns Whether a reason is required.
 */
export function approvalReasonRequired(approval: IApproval, outcome: IApprovalOutcome | undefined): boolean {
  return outcome === "reject"
    ? approval.policy.decisionReason !== "optional"
    : approval.policy.decisionReason === "always";
}
