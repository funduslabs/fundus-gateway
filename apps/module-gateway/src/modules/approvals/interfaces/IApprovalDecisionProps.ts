import type { IApproval } from "@fundusstack/gateway-sdk";

/** The request to decide. */
export interface IApprovalDecisionProps {
  /** The request. */
  readonly approval: IApproval;
}
