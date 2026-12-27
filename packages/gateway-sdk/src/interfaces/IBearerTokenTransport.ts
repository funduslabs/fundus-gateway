import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";

/**
 * The transport of automation: a platform token sent as
 * `Authorization: Bearer` to the tenant origin, where the platform proxy
 * authenticates it and forwards the request to the gateway.
 */
export interface IBearerTokenTransport {
  /** The token for the next request, or why there is none; read before every request. */
  readonly token: () => Promise<IResult<string, IApiError>>;
}
