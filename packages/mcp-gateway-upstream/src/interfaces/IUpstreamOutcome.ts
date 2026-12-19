import type { IJsonRpcError } from "./IJsonRpcError.ts";

/**
 * The upstream server's answer to a call, passed through unchanged: its `result` (a tool result, `isError: true` included, or
 * an `input_required` result), or its JSON-RPC `error`.
 */
export type IUpstreamOutcome =
  | { readonly result: Readonly<Record<string, unknown>>; readonly error?: undefined }
  | { readonly error: IJsonRpcError; readonly result?: undefined };
