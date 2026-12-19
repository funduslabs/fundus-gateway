/**
 * Codes of the `FundusError`s the upstream client fails with. The MCP
 * endpoint maps them to JSON-RPC codes: `-31005` for an
 * upstream that did not answer, `-31006` for a response that was too large.
 */
export const UPSTREAM_ERROR_CODES = {
  /** The URL is not `https` (or `http` without the operator's consent), or holds user info or a fragment. */
  urlRefused: "upstream_url_refused",
  /** The way out of the installation refused the server's address: loopback, metadata, the cluster or a blocked network. */
  addressForbidden: "upstream_address_forbidden",
  /** The way out reached no server, a reset, or the stream ended early. */
  unreachable: "upstream_unreachable",
  /** No complete answer within the call timeout. */
  timedOut: "upstream_timed_out",
  /** The caller cancelled the request. */
  cancelled: "upstream_cancelled",
  /** More bytes than the response size limit, received or decoded. */
  responseTooLarge: "upstream_response_too_large",
  /** `401`: the server wants a credential; `details.resourceMetadata` names its Protected Resource Metadata. */
  unauthorized: "upstream_unauthorized",
  /** A redirect other than `307`/`308` to the server's own origin, or more than 3. */
  redirectRefused: "upstream_redirect_refused",
  /** An HTTP status without a JSON-RPC answer. */
  httpError: "upstream_http_error",
  /** An answer that is not the JSON-RPC response to the request, or a result of the wrong shape. */
  protocolError: "upstream_protocol_error",
  /** A JSON-RPC error answering a request the gateway makes itself (`tools/list`). */
  rpcError: "upstream_rpc_error",
  /** The way out of the installation, which guards every upstream request, cannot be reached or refused the gateway itself. */
  guardUnavailable: "upstream_guard_unavailable",
} as const;
