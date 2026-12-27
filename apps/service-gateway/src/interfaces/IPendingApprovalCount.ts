/** The open approval requests of one subject type. */
export interface IPendingApprovalCount {
  /** Open requests. */
  readonly count: number;
  /** When the oldest of them was created; `null` without one. */
  readonly oldestCreatedAt: Date | null;
}
