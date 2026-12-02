import type { RequestContext } from "../interfaces/RequestContext.ts";
import { callerPlatformClientOf } from "../clients/platform/callerPlatformClientOf.ts";

/**
 * Whether the caller holds a per-object permission of the schema fragment
 * (`mcp_gateway/server#manage`, ADR 0001 §1) on one object, asked of
 * SpiceDB through the platform's authorisation API, fully consistent. An
 * object that does not exist in SpiceDB grants nothing.
 */
export function holdsObjectPermission(
  context: Pick<RequestContext, "config" | "caller">,
  objectPermission: string,
  objectId: string,
): Promise<boolean> {
  const [type, permission] = objectPermission.split("#");
  return callerPlatformClientOf(context).authz.check({
    resource: `${type}:${objectId}`,
    permission: permission ?? "",
    consistency: { kind: "full" },
  });
}
