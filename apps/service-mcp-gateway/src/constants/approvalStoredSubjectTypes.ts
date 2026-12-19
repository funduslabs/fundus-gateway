import { approvalSubjectTypes } from "./approvalSubjectTypes.ts";

/**
 * Every subject type a stored request can have: those of
 * `approvalSubjectTypes`, and `pseudonym` for a re-identification, whose requests are read only through the
 * re-identification and never through `/v1/approvals`.
 */
export const approvalStoredSubjectTypes = [...approvalSubjectTypes, "pseudonym"] as const;
