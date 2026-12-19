import type { IApprovalRow } from "../../../interfaces/IApprovalRow.ts";

/** A final decision on a server's approval request, as it is applied to the server. */
export interface IServerDecision {
  /** The server's ID. */
  readonly serverId: string;
  /** The request's ID. */
  readonly approvalId: string;
  /** The decided request. */
  readonly approval: IApprovalRow;
  /** The outcome. */
  readonly kind: "approved" | "rejected";
  /** Whether the requester approved the server. */
  readonly isSelfApproved: boolean;
}
