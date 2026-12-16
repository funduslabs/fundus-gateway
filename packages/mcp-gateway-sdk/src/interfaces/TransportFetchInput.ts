import type { FetchFunction } from "@fundusstack/api-client";
import type { GatewayTransport } from "./GatewayTransport.ts";

/** Input of `createTransportFetch`. */
export interface TransportFetchInput {
  /** The origin every request goes to. */
  readonly origin: string;
  /** Where the credential comes from. */
  readonly transport: GatewayTransport;
  /** `fetch` to use instead of the global one. */
  readonly fetch?: FetchFunction;
}
