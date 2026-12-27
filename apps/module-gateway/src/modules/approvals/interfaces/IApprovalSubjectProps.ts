import type { IApproval } from "@fundusstack/gateway-sdk";

/** The request whose subject is named. */
export interface IApprovalSubjectProps {
  /** The request. */
  readonly approval: IApproval;
}
