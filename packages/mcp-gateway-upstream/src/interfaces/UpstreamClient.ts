import type { IResult } from "@fundusstack/core";
import type { ToolCall } from "./ToolCall.ts";
import type { UpstreamError } from "./UpstreamError.ts";
import type { UpstreamOutcome } from "./UpstreamOutcome.ts";
import type { UpstreamRequestOptions } from "./UpstreamRequestOptions.ts";
import type { UpstreamServer } from "./UpstreamServer.ts";
import type { UpstreamTool } from "./UpstreamTool.ts";

/**
 * The gateway's client for upstream MCP servers (`createUpstreamClient`).
 * Every request returns an `IResult` whose error has an upstream error
 * code, or `internal` for a request the client cannot build.
 */
export interface UpstreamClient {
  /**
   * Every tool of the server: all pages of a fresh `tools/list`, nothing
   * cached; `upstream_rpc_error` when the server answers with a JSON-RPC error.
   */
  listTools(
    server: UpstreamServer,
    options?: UpstreamRequestOptions,
  ): Promise<IResult<UpstreamTool[], UpstreamError>>;
  /** One round of a `tools/call`; the server's result or JSON-RPC error is passed through. */
  callTool(
    server: UpstreamServer,
    call: ToolCall,
    options?: UpstreamRequestOptions,
  ): Promise<IResult<UpstreamOutcome, UpstreamError>>;
  /**
   * Takes the current address guard now instead of at the next request:
   * pooled connections of the old guard are dropped, connections still
   * resolving or reaching an address the new guard refuses are closed.
   * Call it when the protected addresses changed. Fails with
   * `upstream_guard_unavailable` while the addresses are not known.
   */
  refreshConnections(): Promise<IResult<void, UpstreamError>>;
  /** Cancels every running request and closes every connection; later requests fail. */
  close(): void;
}
