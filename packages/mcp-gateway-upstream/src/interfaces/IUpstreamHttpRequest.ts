/** One HTTP request of the upstream client to an upstream server (`IUpstreamSend`). */
export interface IUpstreamHttpRequest {
  /** The URL of the server, or of a redirect the client follows. */
  readonly url: URL;
  /** The tenant the request is made for: the way out presents its client certificate. */
  readonly tenantId: string;
  /** Always `POST`: every request carries one JSON-RPC message. */
  readonly method: "POST";
  /** The headers, the target system's credential included. */
  readonly headers: Readonly<Record<string, string>>;
  /** The JSON-RPC message. */
  readonly body: string;
  /** Ends the request and its answer: the timeout and the caller's cancellation. */
  readonly signal: AbortSignal;
}
