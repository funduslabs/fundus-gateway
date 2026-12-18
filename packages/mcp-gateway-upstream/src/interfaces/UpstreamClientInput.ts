import type { ClientInfo } from "./ClientInfo.ts";
import type { UpstreamLimits } from "./UpstreamLimits.ts";
import type { UpstreamSend } from "./UpstreamSend.ts";

/** Input of `createUpstreamClient`. */
export interface UpstreamClientInput {
  /** Sends every request: through the way out of `service-gateway` in the service. */
  readonly send: UpstreamSend;
  /** Allows `http` upstream URLs; only `https` otherwise. */
  readonly allowHttp?: boolean;
  /** The gateway as `clientInfo`. */
  readonly clientInfo: ClientInfo;
  /** Limits of a server that sets none. */
  readonly defaults: UpstreamLimits;
  /** The operator's maximum of each limit. */
  readonly maxima: UpstreamLimits;
  /** Most pages of one `tools/list`; 100 by default. */
  readonly maxPages?: number;
}
