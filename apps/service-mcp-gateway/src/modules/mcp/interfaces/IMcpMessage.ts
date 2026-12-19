import type { IJsonRpcId } from "../../../interfaces/IJsonRpcId.ts";

/** The one JSON-RPC message of an MCP request body: a request (with `id`) or a notification. */
export interface IMcpMessage {
  /** The request's id; absent for a notification. */
  readonly id?: IJsonRpcId;
  /** The method, e.g. `tools/call`. */
  readonly method: string;
  /** The parameters, `_meta` included. */
  readonly params: Readonly<Record<string, unknown>>;
}
