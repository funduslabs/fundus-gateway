import type { IApproval } from "@fundusstack/mcp-gateway-sdk";

/** The request whose decisions are shown. */
export interface IApprovalHistorySectionProps {
  /** The request. */
  readonly approval: IApproval;
}
