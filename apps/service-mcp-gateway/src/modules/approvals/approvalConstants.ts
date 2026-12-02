/** Where an approval request stands, as `@funduslabs/approvals` defines it. */
export const approvalStatuses = ["pending", "approved", "rejected", "withdrawn", "expired"] as const;

/** The resource types an approval request can be about: servers (FUN-69); tools and prompts follow with pinning (FUN-72). */
export const approvalSubjectTypes = ["servers"] as const;

/**
 * Why an approver should look twice: `shared_credential` when the server
 * reaches its target system with one credential for every user, so all
 * users see what that account sees.
 */
export const approvalWarnings = ["shared_credential"] as const;
