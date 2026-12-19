import type { OAUTH_CLIENT_AUTH_METHODS } from "../constants/OAUTH_CLIENT_AUTH_METHODS.ts";

/**
 * The OAuth configuration of an `oauth_per_person` server:
 * what replaces discovery and Dynamic Client Registration where the target
 * needs it. Everything `null` discovers and registers.
 */
export interface IServerOAuthConfiguration {
  /** The authorization server, for a target without Protected Resource Metadata. */
  readonly issuer: string | null;
  /** A client registered at the target beforehand. */
  readonly client: {
    /** Its client id. */
    readonly clientId: string;
    /** The secret reference of its secret; `null` for a public client or a stored secret. */
    readonly clientSecretReference: string | null;
    /** Its stored secret, encrypted; `null` for a public client or a reference. */
    readonly clientSecret: string | null;
    /** How it authenticates at the token endpoint. */
    readonly tokenEndpointAuthMethod: (typeof OAUTH_CLIENT_AUTH_METHODS)[number];
  } | null;
  /** The scopes to ask for; `null` asks for the target's. */
  readonly scopes: readonly string[] | null;
}
