import type { JsonRpcErrorObject } from "./JsonRpcErrorObject.ts";
import type { JsonRpcId } from "./JsonRpcId.ts";

/**
 * What the endpoint answers to one message: `202` for an accepted
 * notification, or the JSON-RPC response to a request, with its result or
 * a JSON-RPC error about the item or the call.
 */
export type McpReply =
  | { readonly kind: "accepted" }
  | {
      readonly kind: "response";
      readonly response:
        | {
            readonly jsonrpc: "2.0";
            readonly id: JsonRpcId;
            readonly result: Readonly<Record<string, unknown>>;
          }
        | { readonly jsonrpc: "2.0"; readonly id: JsonRpcId; readonly error: JsonRpcErrorObject };
    };
