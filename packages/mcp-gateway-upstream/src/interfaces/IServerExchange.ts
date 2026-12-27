import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IExchangeWithServerArgs } from "./IExchangeWithServerArgs.ts";
import type { IUpstreamError } from "./IUpstreamError.ts";
import type { IUpstreamOutcome } from "./IUpstreamOutcome.ts";

/**
 * Sends one JSON-RPC request of the upstream client to a server in the
 * protocol version the server speaks (`createEraRouter`).
 */
export interface IServerExchange {
  (args: IExchangeWithServerArgs): Promise<IResult<IUpstreamOutcome, IUpstreamError>>;
}
