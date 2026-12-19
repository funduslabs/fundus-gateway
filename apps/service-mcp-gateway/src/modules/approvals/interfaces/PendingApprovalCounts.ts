import type { PendingApprovalCount } from "./PendingApprovalCount.ts";

/** The open approval requests of servers and of tools. */
export interface PendingApprovalCounts {
  /** Requests about a server with the tools its discovery listed. */
  readonly servers: PendingApprovalCount;
  /** Requests about a tool added or changed after its server was approved. */
  readonly tools: PendingApprovalCount;
}
