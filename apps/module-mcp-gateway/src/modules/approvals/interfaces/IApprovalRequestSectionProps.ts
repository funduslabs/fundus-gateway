import type { Approval } from "@fundusstack/mcp-gateway-sdk";

/** The request whose requester and reason are shown. */
export interface IApprovalRequestSectionProps {
  /** The request. */
  readonly approval: Approval;
}
