/** A pre-registered OAuth client as entered. */
export interface IOAuthClientValues {
  /** The client ID the provider gave. */
  readonly clientId: string;
  /** How the client authenticates at the provider. */
  readonly method: "client_secret_basic" | "client_secret_post" | "none";
  /** The reference of the platform secret that holds the client secret; `null` for none. */
  readonly clientSecretReference: string | null;
  /** The issuer of the provider's authorization server; empty for the one the server names. */
  readonly issuer: string;
  /** The scopes to ask for, separated by spaces; empty for those the target names. */
  readonly scopes: string;
}
