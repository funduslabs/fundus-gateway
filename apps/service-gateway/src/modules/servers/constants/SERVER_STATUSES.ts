/**
 * Where a server stands: `discovery_pending` while its tools
 * could not be discovered without a credential it does not have yet, then
 * `pending_approval` until an approver decides, `approved` or `rejected`
 * after that, and `blocked` while an approver has stopped an approved
 * server. Only an `approved` server is available.
 */
export const SERVER_STATUSES = [
  "discovery_pending",
  "pending_approval",
  "approved",
  "rejected",
  "blocked",
] as const;
