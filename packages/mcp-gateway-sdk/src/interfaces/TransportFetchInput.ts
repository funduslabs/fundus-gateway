import type { ApiError, FetchFunction } from "@fundusstack/api-client";
import type { IResult } from "@fundusstack/core";
import type { GatewayTransport } from "./GatewayTransport.ts";

/** Input of `createTransportFetch`. */
export interface TransportFetchInput {
  /** The origin every request goes to, or why the client has none; then every request fails with it. */
  readonly origin: IResult<string, ApiError>;
  /** Where the credential comes from. */
  readonly transport: GatewayTransport;
  /** `fetch` to use instead of the global one. */
  readonly fetch?: FetchFunction;
}
