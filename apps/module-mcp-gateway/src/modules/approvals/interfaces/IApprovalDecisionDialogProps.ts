import type { Approval } from "@fundusstack/mcp-gateway-sdk";
import type { IApprovalDecision } from "./IApprovalDecision.ts";

/** The pending request to decide, and the state of its decision. */
export interface IApprovalDecisionDialogProps {
  /** The request. */
  readonly approval: Approval;
  /** The state of the decision. */
  readonly decision: IApprovalDecision;
}
