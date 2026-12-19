import type { IClientInfo } from "./IClientInfo.ts";
import type { IUpstreamLimits } from "./IUpstreamLimits.ts";
import type { IUpstreamSend } from "./IUpstreamSend.ts";

/** Input of `createUpstreamClient`. */
export interface ICreateUpstreamClientArgs {
  /** Sends every request: through the way out of `service-gateway` in the service. */
  readonly send: IUpstreamSend;
  /** Allows `http` upstream URLs; only `https` otherwise. */
  readonly isHttpAllowed?: boolean;
  /** The gateway as `clientInfo`. */
  readonly clientInfo: IClientInfo;
  /** Limits of a server that sets none. */
  readonly defaults: IUpstreamLimits;
  /** The operator's maximum of each limit. */
  readonly maxima: IUpstreamLimits;
  /** Most pages of one `tools/list`; 100 by default. */
  readonly maxPages?: number;
}
