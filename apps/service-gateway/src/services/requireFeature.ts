import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { DEMO_FEATURES, type IDemoFeatureName } from "@fundusstack/gateway-sdk/contracts";
import { createRequireFeature } from "@fundusstack/platform-sdk";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { callerPlatformClientOf } from "./callerPlatformClientOf.ts";

/** Asks the platform for the demo mode of the caller's tenant, on every use. */
const requireDeclaredFeature = createRequireFeature(DEMO_FEATURES);

/**
 * Refuses a feature that is off in demos (`DEMO_FEATURES`). An operation
 * asks after its permission check, before it calls the server or its
 * authorization server or stores anything, and never inside a transaction:
 * the answer comes from the platform.
 *
 * @param context - The request with its caller, whose tenant is asked for.
 * @param feature - The declared name of the feature.
 * @returns Ok when the feature is available, `403` `feature_off_in_demo` in a demo, or `503` `demo_mode_unknown`,
 *   with the platform's `Retry-After`, when the platform does not say which one it is.
 */
export async function requireFeature(
  context: Pick<IRequestContext, "platform" | "caller" | "callerCredentials">,
  feature: IDemoFeatureName,
): Promise<IResult<void, IRequestError>> {
  const available = await requireDeclaredFeature(callerPlatformClientOf(context), feature);
  if (available.isOk) return ok(undefined);
  const { retryAfter } = available.error;
  return err({
    ...requestErrorOfStack(available.error),
    ...(retryAfter === undefined ? {} : { headers: { "Retry-After": String(retryAfter) } }),
  });
}
