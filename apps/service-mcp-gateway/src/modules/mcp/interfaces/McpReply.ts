import type { JsonRpcId } from "./JsonRpcId.ts";
import type { McpStream } from "./McpStream.ts";
import type { McpResponse } from "./McpResponse.ts";

/**
 * What the endpoint answers to one message: `202` for an accepted
 * notification, the JSON-RPC response to a request, or, for a request that
 * goes upstream, an event stream whose last message is the response
 * `run` resolves to.
 */
export type McpReply =
  | { readonly kind: "accepted" }
  | { readonly kind: "response"; readonly response: McpResponse }
  | {
      readonly kind: "stream";
      readonly id: JsonRpcId;
      readonly run: (stream: McpStream) => Promise<McpResponse>;
    };
