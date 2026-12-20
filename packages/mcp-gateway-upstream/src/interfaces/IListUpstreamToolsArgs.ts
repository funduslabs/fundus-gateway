import type { ICreateUpstreamClientArgs } from "./ICreateUpstreamClientArgs.ts";
import type { IServerExchange } from "./IServerExchange.ts";
import type { IUpstreamRequestContext } from "./IUpstreamRequestContext.ts";
import type { IUpstreamServer } from "./IUpstreamServer.ts";

/** Input of `listUpstreamTools`. */
export interface IListUpstreamToolsArgs {
  /** The input of the client: its sender, its limits and its `clientInfo`. */
  readonly client: ICreateUpstreamClientArgs;
  /** Aborted when the client is closed, which cancels every request it still runs. */
  readonly closing: AbortSignal;
  /** Sends each page in the era the server speaks. */
  readonly exchange: IServerExchange;
  /** Most pages of one list. */
  readonly maxPages: number;
  /** The server whose tools are listed. */
  readonly server: IUpstreamServer;
  /** The caller's credential headers, trace and cancellation. */
  readonly options: IUpstreamRequestContext;
}
