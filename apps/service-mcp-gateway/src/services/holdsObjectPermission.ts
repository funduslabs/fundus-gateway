import { err, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { callerPlatformClientOf } from "./callerPlatformClientOf.ts";

/**
 * Whether the caller holds a per-object permission of the schema fragment
 * (`mcp_gateway/server#manage`) on one object, asked of
 * SpiceDB through the platform's authorisation API, fully consistent. An
 * object that does not exist in SpiceDB grants nothing.
 *
 * @param context - The caller, the platform's access and the credentials that act for the caller.
 * @param objectPermission - The object type and permission as `<type>#<permission>`.
 * @param objectId - The ID of the object.
 * @returns Whether the permission is held, or the error of a failed check.
 */
export async function holdsObjectPermission(
  context: Pick<IRequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  objectPermission: string,
  objectId: string,
): Promise<IResult<boolean, IRequestError>> {
  const [type, permission] = objectPermission.split("#");
  const allowed = await callerPlatformClientOf(context).authz.check({
    resource: `${type}:${objectId}`,
    permission: permission ?? "",
    consistency: { kind: "full" },
  });
  return allowed.isOk ? allowed : err(requestErrorOfStack(allowed.error));
}
