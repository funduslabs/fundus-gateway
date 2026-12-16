import { createPlatformClient, forwardedJwt, type PlatformClient } from "@fundusstack/platform-sdk";
import type { RequestContext } from "../../interfaces/RequestContext.ts";
import { platformAccessOf } from "./platformAccessOf.ts";

/**
 * The platform API on behalf of the caller: requests carry
 * the product JWT the request came with, so the platform answers for the
 * caller's tenant and principal only.
 */
export function callerPlatformClientOf(context: Pick<RequestContext, "platform" | "caller">): PlatformClient {
  return createPlatformClient({
    ...platformAccessOf(context.platform),
    transport: forwardedJwt(context.caller.token),
  });
}
