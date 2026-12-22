/** The OAuth settings of a server's credentials that the update's refinement checks. */
export interface IOAuthClientSettings {
  /** The issuer the administrator named. */
  readonly issuer?: string | undefined;
  /** The client registered beforehand. */
  readonly clientId?: string | undefined;
  /** The reference of the platform secret that holds its secret. */
  readonly clientSecretReference?: string | undefined;
  /** How the client authenticates at the token endpoint. */
  readonly tokenEndpointAuthMethod?: string | undefined;
}
