import type { IJsonRpcId } from "./IJsonRpcId.ts";
import type { IMcpStream } from "./IMcpStream.ts";
import type { IMcpResponse } from "./IMcpResponse.ts";

/**
 * What the endpoint answers to one message: `202` for an accepted
 * notification, the JSON-RPC response to a request, or, for a request that
 * goes upstream, an event stream whose last message is the response
 * `run` resolves to.
 */
export type IMcpReply =
  | { readonly kind: "accepted" }
  | { readonly kind: "response"; readonly response: IMcpResponse }
  | {
      readonly kind: "stream";
      readonly id: IJsonRpcId;
      readonly run: (stream: IMcpStream) => Promise<IMcpResponse>;
    };
