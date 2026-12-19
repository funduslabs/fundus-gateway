/**
 * The OAuth configuration of an `oauth_per_person` server for
 * `servers.updateCredentials`: what replaces discovery,
 * registration or the target's scopes. Left-out members are discovered,
 * registered or the target's; the client's secret is a secret reference, or
 * the secret itself, which the gateway stores encrypted and never answers.
 */
export interface IServerOAuthChanges {
  /** The authorization server, for a target without Protected Resource Metadata. */
  readonly issuer?: string;
  /** A client registered at the target beforehand. */
  readonly clientId?: string;
  /** Where its secret lies (`vault://…`, `azkv://…`). */
  readonly clientSecretReference?: string;
  /** Its secret, stored by the gateway; instead of `clientSecretReference`. */
  readonly clientSecret?: string;
  /** How it authenticates; `client_secret_basic` with a secret, `none` without. */
  readonly tokenEndpointAuthMethod?: "client_secret_basic" | "client_secret_post" | "none";
  /** The scopes to ask for. */
  readonly scopes?: readonly string[];
}
