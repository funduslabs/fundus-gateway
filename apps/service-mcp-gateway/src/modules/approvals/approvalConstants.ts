/** Where an approval request stands, as `@funduslabs/approvals` defines it. */
export const approvalStatuses = ["pending", "approved", "rejected", "withdrawn", "expired"] as const;

/**
 * The resource types an approval request can be about: a server with the
 * tools its discovery listed (ADR 0009), or one tool whose definition was
 * added or changed after its server was approved (ADR 0013 §3). Prompts
 * follow with their discovery.
 */
export const approvalSubjectTypes = ["servers", "tools"] as const;

/**
 * Every subject type a stored request can have: those of
 * `approvalSubjectTypes`, and `pseudonym` for a re-identification
 * (ADR 0003 §3), whose requests are read only through the
 * re-identification and never through `/v1/approvals`.
 */
export const approvalStoredSubjectTypes = [...approvalSubjectTypes, "pseudonym"] as const;

/** What happened to a tool definition an approval request is about (ADR 0013 §3). */
export const approvalDefinitionChanges = ["added", "changed"] as const;

/**
 * Why an approver should look twice: `shared_credential` when the server
 * reaches its target system with one credential for every user, so all
 * users see what that account sees.
 */
export const approvalWarnings = ["shared_credential"] as const;
