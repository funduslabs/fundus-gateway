/**
 * What lets a pending discovery run: the registering person connects their
 * account (`oauth_per_person`) or an administrator configures the server's
 * credential (`secret_reference`, `dynamic_secret`, `stored_secret`).
 */
export const DISCOVERY_NEXT_STEPS = ["connect_account", "configure_credentials"] as const;
