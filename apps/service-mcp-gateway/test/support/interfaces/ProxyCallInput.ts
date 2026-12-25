/** A request a principal sends to the gateway through the fake platform's proxy, with headers of its own. */
export interface ProxyCallInput {
  /** The principal's name in the scenario. */
  readonly name: string;
  /** HTTP method. */
  readonly method: string;
  /** Path below `/api/mcp-gateway`, with `{name}` values not yet filled in. */
  readonly path: string;
  /** Further request headers, such as `If-Match` or `Idempotency-Key`, with `{name}` values not yet filled in. */
  readonly headers?: Readonly<Record<string, string>>;
  /** A JSON:API document, with `{name}` values not yet filled in. */
  readonly body?: string;
  /** The `Host` the request names instead of the principal's own tenant's. */
  readonly host?: string;
  /** The name of an application acting for the principal (`act`), remembered with its id. */
  readonly application?: string;
}
