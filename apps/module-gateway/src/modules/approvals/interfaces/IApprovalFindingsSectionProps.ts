import type { IApproval } from "@fundusstack/gateway-sdk";

/** The request whose suspicious passages are shown. */
export interface IApprovalFindingsSectionProps {
  /** The request. */
  readonly approval: IApproval;
}
