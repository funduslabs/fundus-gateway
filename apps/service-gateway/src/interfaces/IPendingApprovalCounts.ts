import type { IPendingApprovalCount } from "./IPendingApprovalCount.ts";

/** The open approval requests of servers and of tools. */
export interface IPendingApprovalCounts {
  /** Requests about a server with the tools its discovery listed. */
  readonly servers: IPendingApprovalCount;
  /** Requests about a tool added or changed after its server was approved. */
  readonly tools: IPendingApprovalCount;
}
