/** The credential modes of a server; a template names the one its server needs. */
export const TEMPLATE_CREDENTIAL_MODES = [
  "none",
  "secret_reference",
  "dynamic_secret",
  "stored_secret",
  "oauth_per_person",
] as const;
