/** The authorization server's metadata an MCP client reads (RFC 8414); the member names are those of the RFC. */
export interface IAuthorizationServerMetadata {
  /** The authorization server's issuer identifier, a URL. */
  readonly issuer: string;
  /** Where the client sends the person for the authorization code. */
  readonly authorization_endpoint: string;
  /** Where the client exchanges the code for tokens. */
  readonly token_endpoint: string;
  /** Where a client registers itself (RFC 7591); absent when the server offers no registration. */
  readonly registration_endpoint?: string;
  /** The `response_type` values the server supports. */
  readonly response_types_supported?: readonly string[];
  /** The grant types the server supports. */
  readonly grant_types_supported?: readonly string[];
  /** The PKCE code challenge methods the server supports, such as `S256`. */
  readonly code_challenge_methods_supported?: readonly string[];
}
