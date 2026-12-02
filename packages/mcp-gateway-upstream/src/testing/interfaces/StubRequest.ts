/** A request the stub MCP server received. */
export interface StubRequest {
  /** The request path. */
  readonly path: string;
  /** The headers, names in lower case. */
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  /** The parsed JSON-RPC body. */
  readonly body: Readonly<Record<string, unknown>>;
  /** The client's port, which tells connections apart. */
  readonly remotePort: number;
}
