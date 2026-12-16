/** Where an approval request stands, as `@fundusstack/approvals` defines it. */
export const approvalStatuses = ["pending", "approved", "rejected", "withdrawn", "expired"] as const;

/**
 * The resource types an approval request can be about: a server with the
 * tools its discovery listed, or one tool whose definition was
 * added or changed after its server was approved. Prompts
 * follow with their discovery.
 */
export const approvalSubjectTypes = ["servers", "tools"] as const;

/**
 * Every subject type a stored request can have: those of
 * `approvalSubjectTypes`, and `pseudonym` for a re-identification, whose requests are read only through the
 * re-identification and never through `/v1/approvals`.
 */
export const approvalStoredSubjectTypes = [...approvalSubjectTypes, "pseudonym"] as const;

/** What happened to a tool definition an approval request is about. */
export const approvalDefinitionChanges = ["added", "changed"] as const;

/**
 * Why an approver should look twice: `shared_credential` when the server
 * reaches its target system with one credential for every user, so all
 * users see what that account sees.
 */
export const approvalWarnings = ["shared_credential"] as const;
