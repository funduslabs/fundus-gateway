import type { IUpstreamLimits } from "./IUpstreamLimits.ts";
import type { IUpstreamSend } from "./IUpstreamSend.ts";

/** A request of the upstream client to a server, ready to send (`serverRequestOf`). */
export interface IServerRequest {
  /** The checked URL of the server. */
  readonly url: URL;
  /** The tenant the request is made for. */
  readonly tenantId: string;
  /** The client's sender, which refuses once the client is closed. */
  readonly send: IUpstreamSend;
  /** The request's headers. */
  readonly headers: Readonly<Record<string, string>>;
  /** The server's limits, capped at the operator's maxima. */
  readonly limits: IUpstreamLimits;
  /** The caller's cancellation and the client's closing. */
  readonly signal: AbortSignal;
}
