import type { UpstreamConnection } from "./UpstreamConnection.ts";
import type { UpstreamLimits } from "./UpstreamLimits.ts";

/** One JSON-RPC request to an upstream server (`exchangeJsonRpc`). */
export interface ExchangeInput {
  /** The checked URL of the server; redirects stay on its origin. */
  readonly url: URL;
  /** The current guard and agent for a hop; asked again before every hop. */
  readonly connectionOf: (protocol: string, signal: AbortSignal) => Promise<UpstreamConnection>;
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
  /** Most decoded bytes this request may still read, when less than `limits.maxResponseBytes` (a list's budget). */
  readonly budgetBytes?: number;
  /** Counts the decoded bytes read, for a list's budget. */
  readonly usage?: { bytes: number };
  /** The caller's cancellation. */
  readonly signal?: AbortSignal;
  /** The request's progress token; only progress for it is relayed. */
  readonly progressToken?: string | number;
  /** Called with the `params` of `notifications/progress` for `progressToken` on a stream. */
  readonly onProgress?: (params: Record<string, unknown>) => void;
}
