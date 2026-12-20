import type { IApiError, IFetchFunction } from "@fundusstack/api-client";
import type { IResult } from "@fundusstack/core";
import type { IGatewayTransport } from "./IGatewayTransport.ts";

/** Input of `createTransportFetch`. */
export interface ICreateTransportFetchArgs {
  /** The origin every request goes to, or why the client has none; then every request fails with it. */
  readonly origin: IResult<string, IApiError>;
  /** Where the credential comes from. */
  readonly transport: IGatewayTransport;
  /** `fetch` to use instead of the global one. */
  readonly fetch?: IFetchFunction;
}
