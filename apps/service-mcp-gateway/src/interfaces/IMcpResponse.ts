import type { IJsonRpcErrorObject } from "./IJsonRpcErrorObject.ts";
import type { IJsonRpcId } from "./IJsonRpcId.ts";

/** The JSON-RPC response to a request, with its result or a JSON-RPC error about the item or the call. */
export type IMcpResponse =
  | {
      readonly jsonrpc: "2.0";
      readonly id: IJsonRpcId;
      readonly result: Readonly<Record<string, unknown>>;
    }
  | { readonly jsonrpc: "2.0"; readonly id: IJsonRpcId; readonly error: IJsonRpcErrorObject };
