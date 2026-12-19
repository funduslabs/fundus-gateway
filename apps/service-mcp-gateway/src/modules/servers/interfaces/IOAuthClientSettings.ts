/** The OAuth settings of a server's credentials that the update's refinement checks. */
export interface IOAuthClientSettings {
  /** The issuer the administrator named. */
  readonly issuer?: string | undefined;
  /** The client registered beforehand. */
  readonly clientId?: string | undefined;
  /** Its secret as a secret reference. */
  readonly clientSecretReference?: string | undefined;
  /** Its secret as a value the gateway stores encrypted. */
  readonly clientSecret?: string | undefined;
  /** How the client authenticates at the token endpoint. */
  readonly tokenEndpointAuthMethod?: string | undefined;
}
