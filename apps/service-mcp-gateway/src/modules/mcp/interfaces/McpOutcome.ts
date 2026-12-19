import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";

/**
 * How a method ends: its result, without
 * `_meta["io.modelcontextprotocol/serverInfo"]`, which the endpoint adds,
 * or a JSON-RPC error about the item or the call.
 */
export type McpOutcome =
  | { readonly result: Readonly<Record<string, unknown>> }
  | { readonly error: JsonRpcErrorObject };
