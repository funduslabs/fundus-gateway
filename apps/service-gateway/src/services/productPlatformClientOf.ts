import { createPlatformClient, type IPlatformClient } from "@fundusstack/platform-sdk";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { platformAccessOf } from "./platformAccessOf.ts";

/**
 * The platform API with the gateway's own service account for the
 * caller's tenant (client credentials): for questions about another
 * subject of the tenant than the caller, in the gateway's namespace, which
 * the gateway's service has decided the caller may ask.
 *
 * @param context - The platform's access, the caller whose tenant it acts in, and the service credentials.
 * @returns A platform client whose requests act as the gateway's service account.
 */
export function productPlatformClientOf(
  context: Pick<IRequestContext, "platform" | "caller" | "serviceCredentials">,
): IPlatformClient {
  return createPlatformClient({
    ...platformAccessOf(context.platform),
    transport: context.serviceCredentials.forTenant(context.caller.tenantId),
  });
}
