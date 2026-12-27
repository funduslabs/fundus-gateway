import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * A refusal of the MCP endpoint before a method runs, which the error
 * handler writes as a JSON-RPC error: the HTTP status of its `code` (the
 * `reason`, repeated in `data.reason`), the JSON-RPC `code` of
 * `mcpErrorCodes` and further `data`.
 */
export interface IMcpError extends IRequestError {
  /** The JSON-RPC error code and the `data` besides `reason`. */
  readonly jsonRpc: { readonly code: number; readonly data?: Readonly<Record<string, unknown>> };
}
