import type { ITraceContext } from "@fundusstack/server-sdk/http";

/** Per-request input of the upstream client. */
export interface IUpstreamRequestContext {
  /**
   * The credential of the target system as HTTP headers (`Authorization`),
   * supplied by the caller for this request. Never the client's own token:
   * the upstream client sees no incoming request. Protocol headers
   * (`Content-Type`, `Accept`, `Mcp-*`, `traceparent`, `Host`, …) are refused.
   */
  readonly headers?: Readonly<Record<string, string>>;
  /** The trace of the request that causes this one; the upstream request is a child span of it. */
  readonly trace?: ITraceContext;
  /** Cancels the request: the connection to the upstream server is closed. */
  readonly signal?: AbortSignal;
}
