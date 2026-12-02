/** How the target system of a server is reached; configured by the credentials work (FUN-77, FUN-82). */
export const credentialModes = ["none", "secret_reference", "dynamic_secret", "oauth_per_person"] as const;

/**
 * Where a server stands (ADR 0009): `discovery_pending` while its tools
 * could not be discovered without a credential it does not have yet, then
 * `pending_approval` until an approver decides, `approved` or `rejected`
 * after that, and `blocked` while an approver has stopped an approved
 * server. Only an `approved` server is available.
 */
export const serverStatuses = [
  "discovery_pending",
  "pending_approval",
  "approved",
  "rejected",
  "blocked",
] as const;

/** The statuses `updateServer` sets: `blocked` blocks an approved server, `approved` unblocks it. */
export const settableServerStatuses = ["approved", "blocked"] as const;

/** The credential modes that reach the target system with one credential for every user. */
export const sharedCredentialModes: readonly string[] = ["secret_reference", "dynamic_secret"];

/**
 * What lets a pending discovery run: the registering person connects their
 * account (`oauth_per_person`) or an administrator configures the server's
 * credential (`secret_reference`, `dynamic_secret`).
 */
export const discoveryNextSteps = ["connect_account", "configure_credentials"] as const;
