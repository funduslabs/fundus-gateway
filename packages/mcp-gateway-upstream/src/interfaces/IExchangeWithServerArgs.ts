import type { ICreateUpstreamClientArgs } from "./ICreateUpstreamClientArgs.ts";
import type { IExchangeBudget } from "./IExchangeBudget.ts";
import type { IToolCall } from "./IToolCall.ts";
import type { IUpstreamRequestContext } from "./IUpstreamRequestContext.ts";
import type { IUpstreamServer } from "./IUpstreamServer.ts";

/** Input of `exchangeWithServer`: one JSON-RPC request of the upstream client to a server. */
export interface IExchangeWithServerArgs {
  /** The input of the client: its sender, its limits and whether plain `http` is allowed. */
  readonly client: ICreateUpstreamClientArgs;
  /** Aborted when the client is closed, which cancels every request it still runs. */
  readonly closing: AbortSignal;
  /** The server the request goes to. */
  readonly server: IUpstreamServer;
  /** The JSON-RPC method. */
  readonly method: string;
  /** The JSON-RPC params. */
  readonly params: Record<string, unknown>;
  /** The caller's credential headers, trace and cancellation. */
  readonly options: IUpstreamRequestContext;
  /** The tool call, for `tools/call`. */
  readonly call?: IToolCall | undefined;
  /** A list's budget across its pages. */
  readonly budget?: IExchangeBudget | undefined;
}
