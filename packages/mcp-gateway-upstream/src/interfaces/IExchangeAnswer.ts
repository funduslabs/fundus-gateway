import type { IUpstreamOutcome } from "./IUpstreamOutcome.ts";

/** The answer to one JSON-RPC request (`exchangeJsonRpc`). */
export interface IExchangeAnswer {
  /** The server's `result` or JSON-RPC `error`. */
  readonly outcome: IUpstreamOutcome;
  /** The HTTP status it came with. */
  readonly status: number;
  /** The `Mcp-Session-Id` the server set: a legacy server's session. */
  readonly sessionId?: string;
}
