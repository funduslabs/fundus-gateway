import type { Approval } from "@fundusstack/mcp-gateway-sdk";

/** The request to decide. */
export interface IApprovalDecisionProps {
  /** The request. */
  readonly approval: Approval;
}
