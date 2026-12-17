import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { spiceDbPermissionNameOf } from "@fundusstack/mcp-gateway-contracts";
import { requestErrorOfStack } from "../results/requestErrorOfStack.ts";
import type { RequestContext } from "../interfaces/RequestContext.ts";
import { callerPlatformClientOf } from "../clients/platform/callerPlatformClientOf.ts";

/**
 * Whether the caller holds every one of the gateway's tenant-wide
 * permissions given, asked of SpiceDB in one batch through the platform's
 * authorisation API as `tenant:<tenantId>#mcp_gateway_<verb>_<noun>`, fully consistent, so a permission revoked a moment ago no
 * longer reads.
 */
export async function holdsAllTenantPermissions(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  permissions: readonly string[],
): Promise<IResult<boolean, RequestError>> {
  const resource = `tenant:${context.caller.tenantId}`;
  const allowed = await callerPlatformClientOf(context).authz.evaluate({
    checks: permissions.map((permission) => ({
      resource,
      permission: spiceDbPermissionNameOf(permission),
    })),
    consistency: { kind: "full" },
  });
  if (!allowed.isOk) return err(requestErrorOfStack(allowed.error));
  return ok(allowed.value.length === permissions.length && allowed.value.every((value) => value));
}
