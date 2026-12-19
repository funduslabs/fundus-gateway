/** The `error` member of a JSON-RPC error response. */
export interface IJsonRpcErrorObject {
  /** A code of `mcpErrorCodes`. */
  readonly code: number;
  /** What happened and, where there is one, what the person can do next. */
  readonly message: string;
  /** Machine-readable details: at least the `reason`. */
  readonly data?: Readonly<Record<string, unknown>>;
}
