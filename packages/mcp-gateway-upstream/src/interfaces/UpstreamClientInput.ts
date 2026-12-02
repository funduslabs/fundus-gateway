import type { AddressGuard } from "@funduslabs/server";
import type { ClientInfo } from "./ClientInfo.ts";
import type { UpstreamLimits } from "./UpstreamLimits.ts";

/** Input of `createUpstreamClient`. */
export interface UpstreamClientInput {
  /**
   * The current address guard, asked before every hop of a request (with
   * the request's signal); a new guard drops the pooled connections
   * (`ProtectedAddressGuard.current` of `@funduslabs/server`).
   */
  readonly guard: (signal: AbortSignal) => Promise<AddressGuard>;
  /** Allows `http` upstream URLs; only `https` otherwise (ADR 0002 §6.4). */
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
