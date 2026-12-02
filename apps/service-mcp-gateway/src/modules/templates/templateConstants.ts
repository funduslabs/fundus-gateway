/** The transports a template may name; the gateway speaks Streamable HTTP only (ADR 0002). */
export const templateTransports = ["streamable_http"] as const;

/** The credential modes of a server (ADR 0008); a template names the one its server needs. */
export const templateCredentialModes = [
  "none",
  "secret_reference",
  "dynamic_secret",
  "oauth_per_person",
] as const;

/**
 * How the OAuth client of the gateway is registered at the authorization
 * server: dynamic client registration, a client id metadata document, or
 * a client the installation registers by hand.
 */
export const clientRegistrations = ["dynamic", "client_id_metadata_document", "pre_registered"] as const;

/** For whom a recommended permission is meant; the administrator picks the users and teams. */
export const recommendationAudiences = ["everyone", "selected_teams"] as const;

/**
 * What a URL variable's value may hold besides its own pattern: letters,
 * digits, `.` and `-`, so a value can never change the scheme, user info,
 * path or query of the URL (ADR 0010 §2).
 */
export const urlVariableCharacters = /^[A-Za-z0-9.-]{1,253}$/u;

/** A `{name}` placeholder in a URL pattern. */
export const urlPlaceholder = /\{([a-z][A-Za-z0-9]{0,31})\}/gu;
