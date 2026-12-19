/**
 * Why a re-identification was closed: `expired` when
 * nobody decided within 7 days, `not_revealed` when the requester did not
 * reveal within the window, `subject_erased` when the person was deleted,
 * `restored` after a database restore.
 */
export const REIDENTIFICATION_CLOSE_REASONS = [
  "expired",
  "not_revealed",
  "subject_erased",
  "restored",
] as const;
