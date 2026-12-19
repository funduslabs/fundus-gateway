import type { JsonRpcId } from "../../../interfaces/JsonRpcId.ts";

/** The one JSON-RPC message of an MCP request body: a request (with `id`) or a notification. */
export interface McpMessage {
  /** The request's id; absent for a notification. */
  readonly id?: JsonRpcId;
  /** The method, e.g. `tools/call`. */
  readonly method: string;
  /** The parameters, `_meta` included. */
  readonly params: Readonly<Record<string, unknown>>;
}
