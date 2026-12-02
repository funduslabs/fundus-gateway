import type { ToolCall } from "./ToolCall.ts";
import type { UpstreamOutcome } from "./UpstreamOutcome.ts";
import type { UpstreamRequestOptions } from "./UpstreamRequestOptions.ts";
import type { UpstreamServer } from "./UpstreamServer.ts";
import type { UpstreamTool } from "./UpstreamTool.ts";

/** The gateway's client for upstream MCP servers (`createUpstreamClient`). */
export interface UpstreamClient {
  /**
   * Every tool of the server: all pages of a fresh `tools/list`, nothing
   * cached (ADR 0002 §4.2, §4.3). Fails with an upstream error code,
   * `upstream_rpc_error` when the server answers with a JSON-RPC error.
   */
  listTools(server: UpstreamServer, options?: UpstreamRequestOptions): Promise<UpstreamTool[]>;
  /** One round of a `tools/call`; the server's result or JSON-RPC error is passed through. */
  callTool(
    server: UpstreamServer,
    call: ToolCall,
    options?: UpstreamRequestOptions,
  ): Promise<UpstreamOutcome>;
  /**
   * Takes the current address guard now instead of at the next request:
   * pooled connections of the old guard are dropped, connections still
   * resolving or reaching an address the new guard refuses are closed.
   * Call it when the protected addresses changed.
   */
  refreshConnections(): Promise<void>;
  /** Cancels every running request and closes every connection; later requests fail. */
  close(): void;
}
