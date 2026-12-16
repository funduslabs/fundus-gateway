import { createPlatformClient, type PlatformClient } from "@fundusstack/platform-sdk";
import type { RequestContext } from "../../interfaces/RequestContext.ts";

/**
 * The platform API with the gateway's own product credential for the
 * caller's tenant: for questions about another subject of
 * the tenant than the caller, in the gateway's namespace, which the
 * gateway's service has decided the caller may ask.
 */
export function productPlatformClientOf(
  context: Pick<RequestContext, "config" | "caller" | "platformCredentials">,
): PlatformClient {
  return createPlatformClient({
    platformUrl: context.config.platform.url ?? context.config.platform.baseUrl,
    transport: context.platformCredentials.forTenant(context.caller.tenantId),
  });
}
