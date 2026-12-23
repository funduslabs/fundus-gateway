import type { IApproval } from "@fundusstack/mcp-gateway-sdk";

/** The request whose suspicious passages are shown. */
export interface IApprovalFindingsSectionProps {
  /** The request. */
  readonly approval: IApproval;
}
