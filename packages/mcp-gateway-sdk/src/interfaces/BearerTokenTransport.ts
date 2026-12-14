/**
 * The transport of automation: a platform token sent as
 * `Authorization: Bearer` to the tenant origin, where the platform proxy
 * authenticates it and forwards the request to the gateway.
 */
export interface BearerTokenTransport {
  /** The token for the next request; read before every request. */
  readonly token: () => Promise<string>;
}
