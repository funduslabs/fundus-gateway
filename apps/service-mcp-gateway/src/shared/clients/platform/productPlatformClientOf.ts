import { createPlatformClient, type PlatformClient } from "@fundusstack/platform-sdk";
import type { RequestContext } from "../../interfaces/RequestContext.ts";
import { platformAccessOf } from "./platformAccessOf.ts";

/**
 * The platform API with the gateway's own product credential for the
 * caller's tenant: for questions about another subject of
 * the tenant than the caller, in the gateway's namespace, which the
 * gateway's service has decided the caller may ask.
 */
export function productPlatformClientOf(
  context: Pick<RequestContext, "platform" | "caller" | "platformCredentials">,
): PlatformClient {
  return createPlatformClient({
    ...platformAccessOf(context.platform),
    transport: context.platformCredentials.forTenant(context.caller.tenantId),
  });
}
