import type { Agent } from "node:http";
import type { AddressGuard } from "@funduslabs/server";
import type { UpstreamLimits } from "./UpstreamLimits.ts";

/** One JSON-RPC request to an upstream server (`exchangeJsonRpc`). */
export interface ExchangeInput {
  /** The checked URL of the server; redirects stay on its origin. */
  readonly url: URL;
  /** The current guard, for IP literals of redirect targets. */
  readonly guard: AddressGuard;
  /** The checked agent of the URL's protocol. */
  readonly agentOf: (protocol: string) => Agent;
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
  /** The caller's cancellation. */
  readonly signal?: AbortSignal;
  /** Called with the `params` of `notifications/progress` on a stream. */
  readonly onProgress?: (params: Record<string, unknown>) => void;
}
