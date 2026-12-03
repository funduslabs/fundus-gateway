/** The open approval requests of one subject type (ADR 0031 §4). */
export interface PendingApprovalCount {
  /** Open requests. */
  readonly count: number;
  /** When the oldest of them was created; `null` without one. */
  readonly oldestCreatedAt: Date | null;
}

/** The open approval requests of servers and of tools. */
export interface PendingApprovalCounts {
  /** Requests about a server with the tools its discovery listed. */
  readonly servers: PendingApprovalCount;
  /** Requests about a tool added or changed after its server was approved. */
  readonly tools: PendingApprovalCount;
}
