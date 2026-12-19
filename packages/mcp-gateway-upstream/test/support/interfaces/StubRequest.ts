/** A request the stub MCP server received. */
export interface StubRequest {
  /** The headers, names in lower case. */
  readonly headers: Readonly<Record<string, string>>;
  /** The parsed JSON-RPC body. */
  readonly body: Readonly<Record<string, unknown>>;
}
