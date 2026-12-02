import { createPlatformClient, forwardedJwt, type PlatformClient } from "@funduslabs/platform-sdk";
import type { RequestContext } from "../../interfaces/RequestContext.ts";

/**
 * The platform API on behalf of the caller (ADR G-0012 §5.1): requests carry
 * the product JWT the request came with, so the platform answers for the
 * caller's tenant and principal only.
 */
export function callerPlatformClientOf(context: Pick<RequestContext, "config" | "caller">): PlatformClient {
  return createPlatformClient({
    platformUrl: context.config.platform.url ?? context.config.platform.baseUrl,
    transport: forwardedJwt(context.caller.token),
  });
}
