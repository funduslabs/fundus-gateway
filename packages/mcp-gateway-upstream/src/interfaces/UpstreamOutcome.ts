import type { JsonRpcError } from "./JsonRpcError.ts";

/**
 * The upstream server's answer to a call, passed through unchanged
 * (ADR 0002 §9): its `result` (a tool result, `isError: true` included, or
 * an `input_required` result), or its JSON-RPC `error`.
 */
export type UpstreamOutcome =
  | { readonly result: Readonly<Record<string, unknown>>; readonly error?: undefined }
  | { readonly error: JsonRpcError; readonly result?: undefined };
