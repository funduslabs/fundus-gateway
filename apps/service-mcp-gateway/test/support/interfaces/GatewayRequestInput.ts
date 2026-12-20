/** A request a scenario sends to a gateway container directly, without the platform proxy. */
export interface GatewayRequestInput {
  /** HTTP method. */
  readonly method: string;
  /** Path and query string, with `{name}` values not yet filled in. */
  readonly path: string;
  /** The bearer token of `Authorization`, if any. */
  readonly bearerToken?: string;
  /** The tenant origin the proxy names in `X-Forwarded-*`, instead of the fake platform's. */
  readonly forwardedOrigin?: string;
  /** More request headers, with `{name}` values not yet filled in. */
  readonly headers?: Readonly<Record<string, string>>;
  /** A JSON:API body, with `{name}` values not yet filled in. */
  readonly body?: string;
}
