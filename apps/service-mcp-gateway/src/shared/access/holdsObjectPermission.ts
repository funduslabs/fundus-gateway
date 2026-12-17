import { err, type IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { requestErrorOfStack } from "../results/requestErrorOfStack.ts";
import type { RequestContext } from "../interfaces/RequestContext.ts";
import { callerPlatformClientOf } from "../clients/platform/callerPlatformClientOf.ts";

/**
 * Whether the caller holds a per-object permission of the schema fragment
 * (`mcp_gateway/server#manage`) on one object, asked of
 * SpiceDB through the platform's authorisation API, fully consistent. An
 * object that does not exist in SpiceDB grants nothing.
 */
export async function holdsObjectPermission(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  objectPermission: string,
  objectId: string,
): Promise<IResult<boolean, RequestError>> {
  const [type, permission] = objectPermission.split("#");
  const allowed = await callerPlatformClientOf(context).authz.check({
    resource: `${type}:${objectId}`,
    permission: permission ?? "",
    consistency: { kind: "full" },
  });
  return allowed.isOk ? allowed : err(requestErrorOfStack(allowed.error));
}
