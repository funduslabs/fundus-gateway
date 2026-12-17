import type { IResult } from "@fundusstack/core";
import type { ExchangeBudget } from "./ExchangeBudget.ts";
import type { UpstreamConnection } from "./UpstreamConnection.ts";
import type { UpstreamError } from "./UpstreamError.ts";
import type { UpstreamLimits } from "./UpstreamLimits.ts";

/** One JSON-RPC request to an upstream server (`exchangeJsonRpc`). */
export interface ExchangeInput {
  /** The checked URL of the server; redirects stay on its origin. */
  readonly url: URL;
  /** The current guard and agent for a hop; asked again before every hop. */
  readonly connectionOf: (
    protocol: string,
    signal: AbortSignal,
  ) => Promise<IResult<UpstreamConnection, UpstreamError>>;
  /** The request's headers. */
  readonly headers: Readonly<Record<string, string>>;
  /** The JSON-RPC request. */
  readonly message: {
    readonly id: string;
    readonly method: string;
    readonly params: Record<string, unknown>;
  };
  /** Limits of this request. */
  readonly limits: UpstreamLimits;
  /** A list's budget across its pages, next to `limits.maxResponseBytes` of this request. */
  readonly budget?: ExchangeBudget;
  /** The caller's cancellation. */
  readonly signal?: AbortSignal;
  /** The request's progress token; only progress for it is relayed. */
  readonly progressToken?: string | number;
  /** Called with the `params` of `notifications/progress` for `progressToken` on a stream. */
  readonly onProgress?: (params: Record<string, unknown>) => void;
}
