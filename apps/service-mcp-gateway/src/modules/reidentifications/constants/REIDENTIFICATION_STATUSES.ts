/**
 * Where a re-identification stands: `requested` until a
 * second person decides, `approved` until the requester reveals the
 * identity once, `revealed` after that, `rejected`, or `closed` without a
 * reveal (`closeReason`).
 */
export const REIDENTIFICATION_STATUSES = ["requested", "approved", "rejected", "revealed", "closed"] as const;
