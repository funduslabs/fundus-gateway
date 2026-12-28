/** What the query of the page says: a server to connect to, or the outcome of a callback. */
export interface IConnectionsPageProps {
  /** `server`: the server a refused MCP call or a failed callback names. */
  readonly serverId?: string;
  /** `connected`: the server the gateway just connected the person's account to. */
  readonly connectedServerId?: string;
  /** `discovery`: why the server that waited for this connection did not list its tools with it. */
  readonly discovery?: string;
  /** `error`: why the last connection did not complete. */
  readonly error?: string;
}
