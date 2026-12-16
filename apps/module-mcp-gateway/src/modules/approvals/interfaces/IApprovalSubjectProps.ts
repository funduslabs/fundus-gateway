import type { Approval } from "@fundusstack/mcp-gateway-sdk";

/** The request whose subject is named. */
export interface IApprovalSubjectProps {
  /** The request. */
  readonly approval: Approval;
}
