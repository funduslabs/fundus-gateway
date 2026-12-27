import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IToolCall } from "./IToolCall.ts";
import type { IUpstreamError } from "./IUpstreamError.ts";
import type { IUpstreamOutcome } from "./IUpstreamOutcome.ts";
import type { IUpstreamRequestContext } from "./IUpstreamRequestContext.ts";
import type { IUpstreamServer } from "./IUpstreamServer.ts";
import type { IUpstreamTool } from "./IUpstreamTool.ts";

/**
 * The gateway's client for upstream MCP servers (`createUpstreamClient`).
 * Every request returns an `IResult` whose error has an upstream error
 * code, or `internal` for a request the client cannot build.
 */
export interface IUpstreamClient {
  /**
   * Every tool of the server: all pages of a fresh `tools/list`, nothing
   * cached; `upstream_rpc_error` when the server answers with a JSON-RPC error.
   */
  listTools(
    server: IUpstreamServer,
    options?: IUpstreamRequestContext,
  ): Promise<IResult<readonly IUpstreamTool[], IUpstreamError>>;
  /** One round of a `tools/call`; the server's result or JSON-RPC error is passed through. */
  callTool(
    server: IUpstreamServer,
    call: IToolCall,
    options?: IUpstreamRequestContext,
  ): Promise<IResult<IUpstreamOutcome, IUpstreamError>>;
  /** Cancels every running request; later requests fail. */
  close(): void;
}
