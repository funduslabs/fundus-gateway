import { APPROVAL_SUBJECT_TYPES } from "./APPROVAL_SUBJECT_TYPES.ts";

/**
 * Every subject type a stored request can have: those of
 * `approvalSubjectTypes`, and `pseudonym` for a re-identification, whose requests are read only through the
 * re-identification and never through `/v1/approvals`.
 */
export const APPROVAL_STORED_SUBJECT_TYPES = [...APPROVAL_SUBJECT_TYPES, "pseudonym"] as const;
