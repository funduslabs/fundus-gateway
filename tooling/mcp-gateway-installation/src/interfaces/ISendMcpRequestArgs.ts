/** Input of `sendMcpRequest`. */
export interface ISendMcpRequestArgs {
  /** The MCP URL of a server or virtual server at the installation. */
  readonly url: string;
  /** The JSON-RPC method, such as `tools/list`. */
  readonly method: string;
  /** The bearer token; none for a request that expects the `401` challenge. */
  readonly accessToken?: string;
  /** The request's `params` besides `_meta`; none when absent. */
  readonly params?: Readonly<Record<string, unknown>>;
}
