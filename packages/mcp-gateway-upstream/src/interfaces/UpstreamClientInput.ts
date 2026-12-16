import type { IResult } from "@fundusstack/core";
import type { AddressGuard, RequestError } from "@fundusstack/server";
import type { ClientInfo } from "./ClientInfo.ts";
import type { UpstreamLimits } from "./UpstreamLimits.ts";

/** Input of `createUpstreamClient`. */
export interface UpstreamClientInput {
  /**
   * The current address guard, asked before every hop of a request (with
   * the request's signal); a new guard drops the pooled connections
   * (`ProtectedAddressGuard.current` of `@fundusstack/server`). A failure
   * fails the request with `upstream_guard_unavailable`.
   */
  readonly guard: (signal: AbortSignal) => Promise<IResult<AddressGuard, RequestError>>;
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
