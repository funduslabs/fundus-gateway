/** An MCP client as the steps play it: its registration, its pending request and its tokens. */
export interface OAuthClient {
  readonly clientId: string;
  readonly redirectUri: string;
  /** PKCE verifier and `state` of the authorization request in flight. */
  verifier?: string;
  state?: string;
  /** The code of the last authorization response. */
  code?: string;
  accessToken?: string;
  refreshToken?: string;
}
