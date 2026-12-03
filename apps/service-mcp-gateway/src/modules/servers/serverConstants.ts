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

/**
 * Where a tool's definition stands (ADR 0013 §2): `pending_approval` until
 * a definition of it is approved (with its server's approval, or on its own
 * when it was added later), `approved` while the listed definition is the
 * pinned one, `changed` while a new definition waits for re-approval and
 * `rejected` when the approver refused the listed definition. Only an
 * `approved` tool is served.
 */
export const toolStatuses = ["pending_approval", "approved", "changed", "rejected"] as const;

/** The credential modes whose credential is a secret reference configured on the server (ADR 0019 §2). */
export const referencedCredentialModes: readonly string[] = ["secret_reference", "dynamic_secret"];

/**
 * How a resolved credential is sent upstream (ADR 0019 §3):
 * `Authorization: Bearer <value>`, or the value as it is in a named header.
 */
export const credentialInjections = ["authorization_bearer", "header"] as const;

/** How a client registered at the target beforehand authenticates at its token endpoint (RFC 6749 §2.3.1). */
export const oauthClientAuthMethods = ["client_secret_basic", "client_secret_post", "none"] as const;
