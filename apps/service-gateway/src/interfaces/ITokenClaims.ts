/** The claims of a verified JWT that `callerOf` reads beyond `PlatformCaller`. */
export interface ITokenClaims {
  /** The expiry in seconds since the epoch; anything else when the token carries none or another value. */
  readonly exp?: unknown;
  /** The space-separated scopes, when the token names any. */
  readonly scope?: unknown;
}
