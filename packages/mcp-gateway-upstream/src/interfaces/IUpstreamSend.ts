import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IUpstreamError } from "./IUpstreamError.ts";
import type { IUpstreamHttpRequest } from "./IUpstreamHttpRequest.ts";

/**
 * Sends one request of the upstream client and resolves with the answer as
 * `fetch` gives it, its body decoded, or with the upstream error of why
 * there is none. It follows no redirect: a redirect is the answer. The
 * service sends through the way out of `service-gateway`
 * (`createWayOutFetch` of `@fundusstack/server-sdk/http`), which refuses blocked
 * addresses (policy § 9.5 (6)).
 */
export interface IUpstreamSend {
  (request: IUpstreamHttpRequest): Promise<IResult<Response, IUpstreamError>>;
}
