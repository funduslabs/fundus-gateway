import type { IExchangeJsonRpcArgs } from "./IExchangeJsonRpcArgs.ts";
import type { IFailureMapper } from "./IFailureMapper.ts";

/** Input of `sendFollowingRedirects`. */
export interface ISendFollowingRedirectsArgs {
  /** The request: the checked URL, the sender, the tenant and the headers. */
  readonly input: Pick<IExchangeJsonRpcArgs, "url" | "tenantId" | "send" | "headers">;
  /** The JSON-RPC message as the body of every hop. */
  readonly body: string;
  /** The request's signal: the timeout and the caller's cancellation. */
  readonly signal: AbortSignal;
  /** Maps a rejection of the sender to its upstream error. */
  readonly fail: IFailureMapper;
}
