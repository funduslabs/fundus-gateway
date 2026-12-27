import { spiceDbPermissionNameOf } from "@fundusstack/mcp-gateway-contracts";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { callerPlatformClientOf } from "./callerPlatformClientOf.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/**
 * Fails with `403` `permission_missing` unless the caller holds a
 * tenant-wide permission of the gateway (`mcp-gateway.manage_servers`),
 * asked of SpiceDB through the platform's authorisation API as
 * `tenant:<tenantId>#mcp_gateway_manage_servers`, fully
 * consistent. Nothing is
 * hidden by a tenant-wide permission, so the answer is `403`, not `404`.
 *
 * @param context - The caller, the platform's access and the credentials that act for the caller.
 * @param permission - The gateway permission required, such as `mcp-gateway.manage_servers`.
 * @returns Ok when it is held, `permission_missing` when not, or the error of a failed check.
 */
export async function requireTenantPermission(
  context: Pick<IRequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  permission: string,
): Promise<IResult<void, IRequestError>> {
  const allowed = await callerPlatformClientOf(context).authz.check({
    resource: `tenant:${context.caller.tenantId}`,
    permission: spiceDbPermissionNameOf(permission),
    // Fully consistent: a permission revoked a moment ago must not let a state change through.
    consistency: { kind: "full" },
  });
  if (!allowed.isOk) return err(requestErrorOfStack(allowed.error));
  if (!allowed.value) {
    return err({ code: "permission_missing", detail: `The permission ${permission} is missing.` });
  }
  return ok(undefined);
}
