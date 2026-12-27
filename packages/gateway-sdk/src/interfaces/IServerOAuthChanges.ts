/**
 * The OAuth configuration of an `oauth_per_person` server for
 * `servers.updateCredentials`: what replaces discovery,
 * registration or the target's scopes. Left-out members are discovered,
 * registered or the target's; the client's secret is the reference of a
 * platform secret, never a value.
 */
export interface IServerOAuthChanges {
  /** The authorization server, for a target without Protected Resource Metadata. */
  readonly issuer?: string;
  /** A client registered at the target beforehand. */
  readonly clientId?: string;
  /** The platform secret that holds its secret (`secret://<folder>/<NAME>`). */
  readonly clientSecretReference?: string;
  /** How it authenticates; `client_secret_basic` with a secret, `none` without. */
  readonly tokenEndpointAuthMethod?: "client_secret_basic" | "client_secret_post" | "none";
  /** The scopes to ask for. */
  readonly scopes?: readonly string[];
}
