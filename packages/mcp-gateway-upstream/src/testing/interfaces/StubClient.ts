/** A client of the stub authorization server: pre-registered, or registered through `/register`. */
export interface StubClient {
  /** The client id. */
  readonly clientId: string;
  /** The client secret; absent for a public client. */
  readonly clientSecret?: string;
  /** The redirect URIs `/authorize` accepts for it. */
  readonly redirectUris: readonly string[];
}
