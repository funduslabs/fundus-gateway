/**
 * Where a re-identification stands: `requested` until a
 * second person decides, `approved` until the requester reveals the
 * identity once, `revealed` after that, `rejected`, or `closed` without a
 * reveal (`closeReason`).
 */
export const reidentificationStatuses = ["requested", "approved", "rejected", "revealed", "closed"] as const;

/** The statuses a re-identification can still leave. */
export const openReidentificationStatuses = ["requested", "approved"] as const;

/**
 * Why a re-identification was closed: `expired` when
 * nobody decided within 7 days, `not_revealed` when the requester did not
 * reveal within the window, `subject_erased` when the person was deleted,
 * `restored` after a database restore.
 */
export const reidentificationCloseReasons = [
  "expired",
  "not_revealed",
  "subject_erased",
  "restored",
] as const;

/** How long a request waits for its decision. */
export const REIDENTIFICATION_DECISION_DAYS = 7;

/** Audit records one request cites at most. */
export const MAX_CITED_RECORDS = 100;
