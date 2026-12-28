/** What is wrong with the values of a pre-registered OAuth client: the key of a message per field, in `pages.servers.credentials.oauth`. */
export interface IOAuthClientErrors {
  /** The error of the client ID. */
  readonly clientId?: string;
  /** The error of the client secret. */
  readonly clientSecretReference?: string;
  /** The error of the issuer. */
  readonly issuer?: string;
  /** The error of the scopes. */
  readonly scopes?: string;
}
