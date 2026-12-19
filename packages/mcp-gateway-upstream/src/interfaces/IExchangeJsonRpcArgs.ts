import type { IExchangeBudget } from "./IExchangeBudget.ts";
import type { IUpstreamLimits } from "./IUpstreamLimits.ts";
import type { IUpstreamSend } from "./IUpstreamSend.ts";

/** One JSON-RPC request to an upstream server (`exchangeJsonRpc`). */
export interface IExchangeJsonRpcArgs {
  /** The checked URL of the server; redirects stay on its origin. */
  readonly url: URL;
  /** The tenant the request is made for. */
  readonly tenantId: string;
  /** Sends every hop of the request. */
  readonly send: IUpstreamSend;
  /** The request's headers. */
  readonly headers: Readonly<Record<string, string>>;
  /** The JSON-RPC request. */
  readonly message: {
    readonly id: string;
    readonly method: string;
    readonly params: Record<string, unknown>;
  };
  /** Limits of this request. */
  readonly limits: IUpstreamLimits;
  /** A list's budget across its pages, next to `limits.maxResponseBytes` of this request. */
  readonly budget?: IExchangeBudget;
  /** The caller's cancellation. */
  readonly signal?: AbortSignal;
  /** The request's progress token; only progress for it is relayed. */
  readonly progressToken?: string | number;
  /** Called with the `params` of `notifications/progress` for `progressToken` on a stream. */
  readonly onProgress?: (params: Record<string, unknown>) => void;
}
