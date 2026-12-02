import type { JsonRpcErrorObject } from "./JsonRpcErrorObject.ts";
import type { McpRequestContext } from "./McpRequestContext.ts";

/**
 * Answers one method of the endpoint: its result, without
 * `_meta["io.modelcontextprotocol/serverInfo"]`, which the endpoint adds,
 * or a JSON-RPC error about the item or the call.
 */
export type McpMethodHandler = (
  context: McpRequestContext,
) => Promise<{ readonly result: Readonly<Record<string, unknown>> } | { readonly error: JsonRpcErrorObject }>;
