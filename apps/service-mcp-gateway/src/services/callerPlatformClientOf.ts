import { createPlatformClient, type IPlatformClient } from "@fundusstack/platform-sdk";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { platformAccessOf } from "./platformAccessOf.ts";

/**
 * The platform API on behalf of the caller: requests carry a JWT the
 * received one was exchanged for (`callerCredentials`), so the platform
 * answers for the caller's tenant and principal only.
 *
 * @param context - The platform's access, the caller and the credentials that exchange the caller's JWT.
 * @returns A platform client whose requests act as the caller.
 */
export function callerPlatformClientOf(
  context: Pick<IRequestContext, "platform" | "caller" | "callerCredentials">,
): IPlatformClient {
  return createPlatformClient({
    ...platformAccessOf(context.platform),
    transport: context.callerCredentials.transportOf(context.caller),
  });
}
