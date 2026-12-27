import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IMcpForward } from "./IMcpForward.ts";
import type { IMcpOutcome } from "./IMcpOutcome.ts";
import type { IMcpRequestContext } from "./IMcpRequestContext.ts";

/**
 * Answers one method of the endpoint: its outcome at once, or, for a
 * request that goes upstream, the work that runs while the answer streams
 * to the client (`forward`). A failure of the gateway before the answer
 * starts is its error, a `500` of the endpoint.
 */
export interface IMcpMethodHandler {
  (
    context: IMcpRequestContext,
  ): Promise<IResult<IMcpOutcome | { readonly forward: IMcpForward }, IRequestError>>;
}
