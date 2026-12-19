/** How the target system of a server is reached; configured by the credentials work (FUN-77, FUN-82). */
export const CREDENTIAL_MODES = [
  "none",
  "secret_reference",
  "dynamic_secret",
  "stored_secret",
  "oauth_per_person",
] as const;
