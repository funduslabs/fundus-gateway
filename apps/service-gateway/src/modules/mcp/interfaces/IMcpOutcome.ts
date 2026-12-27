import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";

/**
 * How a method ends: its result, without
 * `_meta["io.modelcontextprotocol/serverInfo"]`, which the endpoint adds,
 * or a JSON-RPC error about the item or the call.
 */
export type IMcpOutcome =
  | { readonly result: Readonly<Record<string, unknown>> }
  | { readonly error: IJsonRpcErrorObject };
