/** How the target system of a server is reached; configured by the credentials work (FUN-77, FUN-82). */
export const credentialModes = ["none", "secret_reference", "dynamic_secret", "oauth_per_person"] as const;

/**
 * Where a server stands: `discovery_pending` while its tools could not be
 * discovered without a credential it does not have yet, then
 * `pending_approval` until an approver decides (FUN-69).
 */
export const serverStatuses = ["discovery_pending", "pending_approval"] as const;

/**
 * What lets a pending discovery run: the registering person connects their
 * account (`oauth_per_person`) or an administrator configures the server's
 * credential (`secret_reference`, `dynamic_secret`).
 */
export const discoveryNextSteps = ["connect_account", "configure_credentials"] as const;
