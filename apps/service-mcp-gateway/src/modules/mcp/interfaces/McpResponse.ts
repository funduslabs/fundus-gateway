import type { JsonRpcErrorObject } from "./JsonRpcErrorObject.ts";
import type { JsonRpcId } from "./JsonRpcId.ts";

/** The JSON-RPC response to a request, with its result or a JSON-RPC error about the item or the call. */
export type McpResponse =
  | {
      readonly jsonrpc: "2.0";
      readonly id: JsonRpcId;
      readonly result: Readonly<Record<string, unknown>>;
    }
  | { readonly jsonrpc: "2.0"; readonly id: JsonRpcId; readonly error: JsonRpcErrorObject };
