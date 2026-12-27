/** How the target system of a server is reached; set at registration, directly or by the template. */
export const CREDENTIAL_MODES = ["none", "secret_reference", "oauth_per_person"] as const;
