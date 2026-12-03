/** A request the stub authorization server's token endpoint received. */
export interface StubTokenRequest {
  /** `authorization_code`, `refresh_token`, … */
  readonly grantType: string;
  /** The client that sent it, as it authenticated or named itself. */
  readonly clientId: string;
  /** How the client authenticated; absent when it did not. */
  readonly authMethod?: string;
  /** The resource indicator (RFC 8707), when sent. */
  readonly resource?: string;
}
